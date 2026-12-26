import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import multer from 'multer';
import { DocumentTypeEnum } from '../../../packages/shared/schemas.ts';
import type {
  DocumentBatchJob,
  DocumentExtractionResult,
  DocumentType,
  PublicDocumentRecord,
  PublicLot,
  StaffRole,
  StoredDocumentRecord,
} from '../../../packages/shared/types.ts';
import { requireAdmin as defaultRequireAdmin, type AuthenticatedRequest } from '../middleware/auth.ts';
import { analyzeDocumentBatch } from '../services/documentIntelligence.ts';
import {
  ALLOWED_EXTENSIONS,
  buildSafeAttachmentHeader,
  cleanupTempFiles,
  computeSha256Hex,
  createTempUploadStorage,
  inferDocumentType,
  isClientMimeCompatible,
  MAX_BATCH_BYTES,
  MAX_BATCH_FILES,
  MAX_FILE_BYTES,
  sanitizeOriginalFileName,
  verifyMagicBytes,
} from '../services/fileSecurity.ts';
import {
  runDocumentBatchJob,
  runDocumentBatchJobAsync as runBatchJobAsync,
  type DocumentAnalyzerFn,
} from '../services/documentJobService.ts';
import {
  createLocalObjectStorageAdapter,
  type ObjectStorageAdapter,
} from '../services/objectStorage.ts';
import type { ServerDataStore } from '../stores/store.ts';

export type { DocumentAnalyzerFn };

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
    storage: createTempUploadStorage(),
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
        let batchId = '';
        try {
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
          batchId = `bat_${crypto.randomUUID().slice(0, 12)}`;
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
            const buffer = file.path ? fs.readFileSync(file.path) : file.buffer;
            if (!buffer || file.size === 0 || buffer.length === 0) {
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

            const magic = verifyMagicBytes(ext, buffer);
            if (!magic.valid) {
              res.status(400).json({ error: 'INVALID_FILE_SIGNATURE', fileName: cleanName });
              return;
            }

            validatedFiles.push({
              buffer,
              size: file.size,
              cleanName,
              ext,
              normalizedMime: magic.normalizedMime,
              sha256: computeSha256Hex(buffer),
              docType: inferDocumentType(cleanName, explicitTypes[idx]),
            });
          }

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
          if (process.env.VERCEL) {
            // Vercel Serverless freezes/terminates after response; run batch inline instead of setImmediate.
            await runDocumentBatchJob(store, batchId, analyzer, objectStorage, options.uploadBaseDir);
            const completedJob = store.getBatchJob(batchId);
            const updatedDocs = store.getDocumentsByBatch(batchId).map(toPublicDocument);
            res.setHeader('Cache-Control', 'private, no-store');
            res.status(200).json({
              batchId,
              jobId,
              accessToken,
              status: completedJob?.status ?? 'DONE',
              documents: updatedDocs,
              extraction: completedJob?.extraction,
              error: completedJob?.error,
            });
            return;
          }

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
          if (!res.headersSent) {
            res.status(500).json({ error: 'DOCUMENT_STORAGE_ERROR' });
          }
        } finally {
          cleanupTempFiles(files);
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
    async (req: AuthenticatedRequest, res: Response) => {
      const doc = store.getDocumentById(String(req.params.id));
      if (!doc) {
        res.status(404).json({ error: 'DOCUMENT_NOT_FOUND' });
        return;
      }

      store.updateBatchStatus(doc.batchId, 'PENDING');
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'REPARSE_DOCUMENT_BATCH',
        entityType: 'DocumentBatch',
        entityId: doc.batchId,
        summary: `Ré-analyse IA déclenchée pour ${doc.fileName}`,
      });

      if (process.env.VERCEL) {
        await runDocumentBatchJob(store, doc.batchId, analyzer, objectStorage, options.uploadBaseDir);
        const completedJob = store.getBatchJob(doc.batchId);
        res.status(200).json({
          batchId: doc.batchId,
          status: completedJob?.status ?? 'DONE',
          extraction: completedJob?.extraction,
          error: completedJob?.error,
        });
        return;
      }

      runBatchJobAsync(store, doc.batchId, analyzer, objectStorage, options.uploadBaseDir);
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
