import crypto from 'node:crypto';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import multer from 'multer';
import { DocumentTypeEnum } from '../../src/shared/schemas.ts';
import type {
  DocumentBatchJob,
  DocumentExtractionResult,
  DocumentType,
  PublicDocumentRecord,
  PublicLot,
  StaffRole,
  StoredDocumentRecord,
} from '../../src/shared/types.ts';
import { requireAdmin as defaultRequireAdmin, type AuthenticatedRequest } from '../middleware/auth.ts';
import { analyzeDocumentBatch } from '../services/documentIntelligence.ts';
import {
  ALLOWED_EXTENSIONS,
  buildSafeAttachmentHeader,
  computeSha256Hex,
  inferDocumentType,
  isClientMimeCompatible,
  MAX_BATCH_BYTES,
  MAX_BATCH_FILES,
  MAX_FILE_BYTES,
  sanitizeOriginalFileName,
  verifyMagicBytes,
} from '../services/fileSecurity.ts';
import {
  createLocalObjectStorageAdapter,
  type ObjectStorageAdapter,
} from '../services/objectStorage.ts';
import type { ServerDataStore } from '../store.ts';

export type DocumentAnalyzerFn = (
  documents: StoredDocumentRecord[],
  lotsCatalog: PublicLot[],
  uploadBaseDir?: string,
  readObjectBuffer?: (storageKey: string) => Promise<Buffer>
) => Promise<DocumentExtractionResult>;

const DOCUMENT_ADMIN_ROLES: StaffRole[] = ['OWNER', 'ADMIN', 'PM'];

function safeTokenMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

function readDocumentAccessToken(req: Request): string {
  const headerToken = req.headers['x-document-token'];
  if (typeof headerToken === 'string' && headerToken.trim().length > 0) {
    return headerToken.trim();
  }
  return typeof req.query.token === 'string' ? req.query.token : '';
}

function toPublicDocument(doc: StoredDocumentRecord): PublicDocumentRecord {
  const { accessToken: _t, storageKey: _k, storageProvider: _p, ...pub } = doc;
  return pub;
}

function parseDocTypesField(raw: unknown): DocumentType[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => {
      const check = DocumentTypeEnum.safeParse(item);
      return check.success ? check.data : 'PLAN_PDF';
    });
  } catch {
    return [];
  }
}

function runBatchJobAsync(
  store: ServerDataStore,
  batchId: string,
  analyzer: DocumentAnalyzerFn,
  objectStorage: ObjectStorageAdapter,
  uploadBaseDir?: string
): void {
  setImmediate(async () => {
    const docs = store.getDocumentsByBatch(batchId);
    if (docs.length === 0) return;

    store.updateBatchStatus(batchId, 'PROCESSING');
    try {
      const extraction = await analyzer(
        docs,
        store.getPublicLots(),
        uploadBaseDir,
        (storageKey) => objectStorage.getObjectBuffer(storageKey)
      );
      store.updateBatchStatus(batchId, 'DONE', extraction);
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : String(error ?? 'DOCUMENT_PARSE_FAILED');
      const upper = rawMessage.toUpperCase();
      const status =
        error && typeof error === 'object' && 'status' in error
          ? Number((error as { status?: unknown }).status)
          : 0;
      const safeError = upper.includes('GEMINI_API_KEY_MISSING')
        ? 'GEMINI_API_KEY_MISSING'
        : upper.includes('API_KEY_INVALID') || upper.includes('PERMISSION_DENIED') || status === 400 || status === 403
          ? 'GEMINI_API_KEY_INVALID'
          : upper.includes('429') || upper.includes('RESOURCE_EXHAUSTED') || status === 429
            ? 'GEMINI_QUOTA_EXCEEDED'
            : upper.includes('503') || upper.includes('UNAVAILABLE') || upper.includes('HIGH DEMAND') || status === 503
              ? 'GEMINI_SERVICE_UNAVAILABLE'
              : 'DOCUMENT_PARSE_FAILED';
      console.error(
        JSON.stringify({
          event: 'doc_parse_failed',
          batchId,
          error: safeError,
          status: status || undefined,
          detail: rawMessage.slice(0, 180),
        })
      );
      store.updateBatchStatus(batchId, 'FAILED', undefined, safeError);
    }
  });
}

export function registerDocumentRoutes(
  app: Express,
  store: ServerDataStore,
  options: {
    uploadLimiter: RequestHandler;
    uploadBaseDir?: string;
    objectStorage?: ObjectStorageAdapter;
    analyzer?: DocumentAnalyzerFn;
    requireAdmin?: (allowedRoles?: StaffRole[]) => RequestHandler;
  }
): void {
  const analyzer = options.analyzer ?? analyzeDocumentBatch;
  const requireAdmin = options.requireAdmin ?? defaultRequireAdmin;
  const objectStorage =
    options.objectStorage ?? createLocalObjectStorageAdapter(options.uploadBaseDir);

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_FILE_BYTES,
      files: MAX_BATCH_FILES,
    },
  });

  app.post(
    '/api/v1/documents/upload',
    options.uploadLimiter,
    (req: Request, res: Response) => {
      upload.array('files', MAX_BATCH_FILES)(req, res, async (multerErr: unknown) => {
        if (multerErr) {
          const code =
            multerErr && typeof multerErr === 'object' && 'code' in multerErr
              ? String((multerErr as { code?: unknown }).code)
              : '';
          res.status(code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
            error: code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_LARGE' : 'UPLOAD_LIMIT_OR_FORMAT_ERROR',
            maxFileBytes: MAX_FILE_BYTES,
          });
          return;
        }

        const files = (req.files as Express.Multer.File[] | undefined) ?? [];
        if (files.length === 0) {
          res.status(400).json({ error: 'NO_FILES_UPLOADED' });
          return;
        }

        const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
        if (totalBytes > MAX_BATCH_BYTES) {
          res.status(413).json({ error: 'BATCH_TOO_LARGE', maxBatchBytes: MAX_BATCH_BYTES });
          return;
        }

        const explicitTypes = parseDocTypesField(req.body?.docTypes);
        const batchId = `bat_${crypto.randomUUID().slice(0, 12)}`;
        const jobId = `job_${crypto.randomUUID().slice(0, 12)}`;
        const accessToken = crypto.randomBytes(18).toString('hex');
        const now = new Date().toISOString();

        const validatedFiles: Array<{
          buffer: Buffer;
          size: number;
          cleanName: string;
          ext: string;
          normalizedMime: string;
          sha256: string;
          docType: DocumentType;
        }> = [];

        for (let idx = 0; idx < files.length; idx += 1) {
          const file = files[idx];
          if (!file.buffer || file.size === 0 || file.buffer.length === 0) {
            res.status(400).json({ error: 'EMPTY_FILE_NOT_ALLOWED' });
            return;
          }

          const cleanName = sanitizeOriginalFileName(file.originalname);
          const ext = path.extname(cleanName).toLowerCase();

          if (!ALLOWED_EXTENSIONS.has(ext)) {
            res.status(400).json({ error: 'UNSUPPORTED_FILE_EXTENSION', fileName: cleanName });
            return;
          }

          if (!isClientMimeCompatible(ext, file.mimetype)) {
            res.status(400).json({ error: 'MIME_TYPE_MISMATCH', fileName: cleanName });
            return;
          }

          const magic = verifyMagicBytes(ext, file.buffer);
          if (!magic.valid) {
            res.status(400).json({ error: 'INVALID_FILE_SIGNATURE', fileName: cleanName });
            return;
          }

          validatedFiles.push({
            buffer: file.buffer,
            size: file.size,
            cleanName,
            ext,
            normalizedMime: magic.normalizedMime,
            sha256: computeSha256Hex(file.buffer),
            docType: inferDocumentType(cleanName, explicitTypes[idx]),
          });
        }

        try {
          const storedDocs: StoredDocumentRecord[] = [];
          for (const vf of validatedFiles) {
            const { storageKey, deduplicated } = await objectStorage.putDeduplicated({
              buffer: vf.buffer,
              ext: vf.ext,
              mimeType: vf.normalizedMime,
              sha256: vf.sha256,
            });
            storedDocs.push({
              id: `doc_${crypto.randomUUID().slice(0, 12)}`,
              batchId,
              accessToken,
              fileName: vf.cleanName,
              mimeType: vf.normalizedMime,
              sizeBytes: vf.size,
              docType: vf.docType,
              storageKey,
              storageProvider: objectStorage.provider,
              sha256: vf.sha256,
              deduplicated,
              parseStatus: 'PENDING',
              jobId,
              createdAt: now,
              updatedAt: now,
            });
          }

          const job: DocumentBatchJob = {
            jobId,
            batchId,
            accessToken,
            status: 'PENDING',
            documentIds: storedDocs.map((d) => d.id),
            createdAt: now,
            updatedAt: now,
          };

          store.saveDocumentBatch(storedDocs, job);
          runBatchJobAsync(store, batchId, analyzer, objectStorage, options.uploadBaseDir);

          res.setHeader('Cache-Control', 'private, no-store');
          res.status(202).json({
            batchId,
            jobId,
            accessToken,
            status: 'PENDING',
            documents: storedDocs.map(toPublicDocument),
          });
        } catch (error) {
          console.error(
            JSON.stringify({
              event: 'document_upload_storage_error',
              batchId,
              provider: objectStorage.provider,
              message: error instanceof Error ? error.message : String(error),
            })
          );
          res.status(500).json({ error: 'DOCUMENT_STORAGE_ERROR' });
        }
      });
    }
  );

  app.get('/api/v1/documents/batch/:batchId/status', (req: Request, res: Response) => {
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'private, no-store');
    const batchId = String(req.params.batchId);
    const token = readDocumentAccessToken(req);
    const job = store.getBatchJob(batchId);
    if (!job || !safeTokenMatch(token, job.accessToken)) {
      res.status(404).json({ error: 'DOCUMENT_BATCH_NOT_FOUND' });
      return;
    }

    const docs = store.getDocumentsByBatch(batchId).map(toPublicDocument);
    res.json({
      batchId: job.batchId,
      jobId: job.jobId,
      status: job.status,
      documents: docs,
      extraction: job.extraction,
      error: job.error,
      updatedAt: job.updatedAt,
    });
  });

  app.get('/api/v1/documents/:id/status', (req: Request, res: Response) => {
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'private, no-store');
    const id = String(req.params.id);
    const token = readDocumentAccessToken(req);
    const doc = store.getDocumentById(id);
    if (!doc || !safeTokenMatch(token, doc.accessToken)) {
      res.status(404).json({ error: 'DOCUMENT_NOT_FOUND' });
      return;
    }

    res.json({ document: toPublicDocument(doc) });
  });

  // Admin document intelligence console endpoints (least-privilege RBAC: OWNER/ADMIN/PM)
  app.get(
    '/api/v1/admin/documents',
    requireAdmin(DOCUMENT_ADMIN_ROLES),
    (_req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ documents: store.getAllPublicDocuments() });
    }
  );

  app.post(
    '/api/v1/admin/documents/:id/parse',
    requireAdmin(DOCUMENT_ADMIN_ROLES),
    (req: AuthenticatedRequest, res: Response) => {
      const doc = store.getDocumentById(String(req.params.id));
      if (!doc) {
        res.status(404).json({ error: 'DOCUMENT_NOT_FOUND' });
        return;
      }

      store.updateBatchStatus(doc.batchId, 'PENDING');
      runBatchJobAsync(store, doc.batchId, analyzer, objectStorage, options.uploadBaseDir);
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'REPARSE_DOCUMENT_BATCH',
        entityType: 'DocumentBatch',
        entityId: doc.batchId,
        summary: `Ré-analyse IA déclenchée pour ${doc.fileName}`,
      });

      res.status(202).json({ batchId: doc.batchId, status: 'PENDING' });
    }
  );

  app.get(
    '/api/v1/admin/documents/:id/download',
    requireAdmin(DOCUMENT_ADMIN_ROLES),
    async (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");

      const doc = store.getDocumentById(String(req.params.id));
      if (!doc) {
        res.status(404).json({ error: 'DOCUMENT_NOT_FOUND' });
        return;
      }

      try {
        // S3 mode: issue short-lived presigned download URL instead of buffering bytes on EC2.
        const presigned = await objectStorage.getPresignedDownloadUrl({
          storageKey: doc.storageKey,
          fileName: doc.fileName,
          mimeType: doc.mimeType,
        });

        store.appendAuditLog({
          actorUid: req.auth?.uid ?? '',
          actorEmail: req.auth?.email ?? '',
          action: 'DOWNLOAD_DOCUMENT',
          entityType: 'Document',
          entityId: doc.id,
          summary: `Téléchargement (${objectStorage.provider}) : ${doc.fileName}`,
        });

        if (presigned) {
          res.json({
            downloadUrl: presigned.url,
            expiresInSeconds: presigned.expiresInSeconds,
            fileName: sanitizeOriginalFileName(doc.fileName),
            mimeType: doc.mimeType,
          });
          return;
        }

        const stream = objectStorage.openLocalReadStream(doc.storageKey);
        if (!stream) {
          res.status(404).json({ error: 'FILE_NOT_ON_DISK' });
          return;
        }
        res.setHeader('Content-Disposition', buildSafeAttachmentHeader(doc.fileName));
        res.type(doc.mimeType);
        stream.pipe(res);
      } catch {
        res.status(403).json({ error: 'FILE_ACCESS_DENIED' });
      }
    }
  );
}
