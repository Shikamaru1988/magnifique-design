import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, RequestHandler, Response } from 'express';
import multer from 'multer';
import {
  CreateDiagnosticLogSchema,
  CreateQualityCheckpointSchema,
  UpdateQualityCheckpointSchema,
  UpsertDiagnosticReceptionSchema,
} from '../../../packages/shared/schemas.ts';
import type { StaffRole } from '../../../packages/shared/types.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  cleanupTempFiles,
  createTempUploadStorage,
  MAX_FILE_BYTES,
  persistUploadedFile,
  sanitizeOriginalFileName,
  verifyMagicBytes,
} from '../services/fileSecurity.ts';
import type { ServerDataStore } from '../stores/store.ts';

const PHOTO_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

function addMonthsIso(dateStr: string, months: number): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function registerDiagnosticSiteRoutes(
  app: Express,
  store: ServerDataStore,
  options: {
    requireAdmin: (allowedRoles?: StaffRole[]) => RequestHandler;
    uploadBaseDir?: string;
  }
): void {
  const { requireAdmin } = options;

  const photoUpload = multer({
    storage: createTempUploadStorage(),
    limits: { fileSize: MAX_FILE_BYTES, files: 4 },
  });

  app.post(
    '/api/v1/admin/projects/:id/logs',
    requireAdmin(['OWNER', 'ADMIN', 'PM']),
    (req: AuthenticatedRequest, res: Response) => {
      const runWithBody = (photoKeys: string[]) => {
        const parsed = CreateDiagnosticLogSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({ error: 'INVALID_SITE_LOG_INPUT', issues: parsed.error.issues });
          return;
        }
        const existing = store.getProjectById(String(req.params.id));
        if (!existing) {
          res.status(404).json({ error: 'PROJECT_NOT_FOUND' });
          return;
        }

        const log = {
          id: `log_${crypto.randomUUID().slice(0, 10)}`,
          milestoneId: parsed.data.milestoneId,
          authorEmail: req.auth?.email ?? '',
          logDate: parsed.data.logDate,
          notes: parsed.data.notes,
          weather: parsed.data.weather,
          blockers: parsed.data.blockers,
          photoKeys,
          createdAt: new Date().toISOString(),
        };
        const saved = store.saveProject({ ...existing, logs: [log, ...existing.logs] });
        store.appendAuditLog({
          actorUid: req.auth?.uid ?? '',
          actorEmail: req.auth?.email ?? '',
          action: 'ADD_SITE_LOG',
          entityType: 'DiagnosticProject',
          entityId: saved.reference,
          summary: `Journal chantier (${log.logDate}) ajouté`,
        });
        res.status(201).json({ project: saved });
      };

      const contentType = req.headers['content-type'] ?? '';
      if (contentType.includes('multipart/form-data')) {
        photoUpload.array('photos', 4)(req, res, (err: unknown) => {
          if (err) {
            res.status(400).json({ error: 'INVALID_PHOTO_UPLOAD' });
            return;
          }
          const files = (req.files as Express.Multer.File[] | undefined) ?? [];
          try {
            const validated: Array<{ buffer: Buffer; ext: string }> = [];
            for (const f of files) {
              const cleanName = sanitizeOriginalFileName(f.originalname);
              const ext = path.extname(cleanName).toLowerCase();
              const buffer = f.path ? fs.readFileSync(f.path) : f.buffer;
              if (!buffer || !PHOTO_EXTENSIONS.has(ext) || !verifyMagicBytes(ext, buffer).valid) {
                res.status(400).json({ error: 'INVALID_PHOTO_SIGNATURE' });
                return;
              }
              validated.push({ buffer, ext });
            }
            const photoKeys = validated.map(
              (v) => persistUploadedFile(v.buffer, v.ext, options.uploadBaseDir).storageKey
            );
            runWithBody(photoKeys);
          } finally {
            cleanupTempFiles(files);
          }
        });
        return;
      }

      runWithBody([]);
    }
  );

  app.post(
    '/api/v1/admin/projects/:id/checkpoints',
    requireAdmin(['OWNER', 'ADMIN', 'PM']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = CreateQualityCheckpointSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_CHECKPOINT_INPUT', issues: parsed.error.issues });
        return;
      }
      const existing = store.getProjectById(String(req.params.id));
      if (!existing) {
        res.status(404).json({ error: 'PROJECT_NOT_FOUND' });
        return;
      }

      const cp = {
        id: `qc_${crypto.randomUUID().slice(0, 10)}`,
        milestoneId: parsed.data.milestoneId,
        lotId: parsed.data.lotId,
        label: parsed.data.label,
        status: parsed.data.status,
        notes: parsed.data.notes,
        checkedByEmail: req.auth?.email ?? '',
        checkedAt: new Date().toISOString(),
      };
      const saved = store.saveProject({ ...existing, checkpoints: [cp, ...existing.checkpoints] });
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'CREATE_QUALITY_CHECKPOINT',
        entityType: 'DiagnosticProject',
        entityId: saved.reference,
        summary: `Point qualité "${cp.label}": ${cp.status}`,
      });
      res.status(201).json({ project: saved });
    }
  );

  app.patch(
    '/api/v1/admin/projects/:id/checkpoints/:checkpointId',
    requireAdmin(['OWNER', 'ADMIN', 'PM']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = UpdateQualityCheckpointSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_CHECKPOINT_UPDATE', issues: parsed.error.issues });
        return;
      }
      const existing = store.getProjectById(String(req.params.id));
      if (!existing) {
        res.status(404).json({ error: 'PROJECT_NOT_FOUND' });
        return;
      }
      const cpId = String(req.params.checkpointId);
      if (!existing.checkpoints.some((c) => c.id === cpId)) {
        res.status(404).json({ error: 'CHECKPOINT_NOT_FOUND' });
        return;
      }
      const checkpoints = existing.checkpoints.map((c) =>
        c.id === cpId
          ? {
              ...c,
              status: parsed.data.status,
              notes: parsed.data.notes ?? c.notes,
              checkedByEmail: req.auth?.email ?? c.checkedByEmail,
              checkedAt: new Date().toISOString(),
            }
          : c
      );
      const saved = store.saveProject({ ...existing, checkpoints });
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'UPDATE_QUALITY_CHECKPOINT',
        entityType: 'DiagnosticProject',
        entityId: saved.reference,
        summary: `Point qualité ${cpId}: ${parsed.data.status}`,
      });
      res.json({ project: saved });
    }
  );

  app.put(
    '/api/v1/admin/projects/:id/reception',
    requireAdmin(['OWNER', 'ADMIN', 'PM']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = UpsertDiagnosticReceptionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_RECEPTION_INPUT', issues: parsed.error.issues });
        return;
      }
      const existing = store.getProjectById(String(req.params.id));
      if (!existing) {
        res.status(404).json({ error: 'PROJECT_NOT_FOUND' });
        return;
      }

      const nowIso = new Date().toISOString();
      const reserves = parsed.data.reserves.map((r) => ({
        id: r.id || `res_${crypto.randomUUID().slice(0, 8)}`,
        lotId: r.lotId,
        description: r.description,
        status: r.status,
        resolvedAt: r.status === 'RESOLVED' ? nowIso : undefined,
      }));
      const hasOpen = reserves.some((r) => r.status === 'OPEN');

      const saved = store.saveProject({
        ...existing,
        status: hasOpen ? 'RECEPTION' : 'WARRANTY',
        reception: {
          receptionDate: parsed.data.receptionDate,
          signedByClientName: parsed.data.signedByClientName,
          signedByEngineer: parsed.data.signedByEngineer,
          warrantyMonths: parsed.data.warrantyMonths,
          warrantyExpiresAt: addMonthsIso(parsed.data.receptionDate, parsed.data.warrantyMonths),
          reserves,
          updatedAt: nowIso,
        },
      });

      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'UPSERT_RECEPTION',
        entityType: 'DiagnosticProject',
        entityId: saved.reference,
        summary: `PV Réception (${saved.reception?.warrantyMonths} mois, réserves ouvertes: ${reserves.filter((r) => r.status === 'OPEN').length})`,
      });
      res.json({ project: saved });
    }
  );
}
