import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, RequestHandler, Response } from 'express';
import {
  CreateDiagnosticMilestoneSchema,
  UpdateDiagnosticMilestoneSchema,
  UpdateDiagnosticProjectStatusSchema,
} from '../../../packages/shared/schemas.ts';
import type { StaffRole } from '../../../packages/shared/types.ts';
import type { AuthenticatedRequest, VerifiedTokenPayload } from '../middleware/auth.ts';
import { resolveConfinedUploadPath } from '../services/fileSecurity.ts';
import type { ServerDataStore } from '../stores/store.ts';
import { registerDiagnosticSiteRoutes } from './diagnosticSiteRoutes.ts';

function safeTokenMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export function registerDiagnosticRoutes(
  app: Express,
  store: ServerDataStore,
  options: {
    requireAdmin: (allowedRoles?: StaffRole[]) => RequestHandler;
    requireVerifiedUser: () => RequestHandler;
    verifyBearer: (req: AuthenticatedRequest) => Promise<VerifiedTokenPayload | null>;
    resolveStaffRole: (email: string | undefined) => StaffRole | null;
    uploadBaseDir?: string;
  }
): void {
  const { requireAdmin, requireVerifiedUser, verifyBearer, resolveStaffRole } = options;

  // Public token-gated project portal view
  app.get('/api/v1/portal/public/:reference', (req: AuthenticatedRequest, res: Response) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const project = store.getPublicProjectByReference(String(req.params.reference), token);
    if (!project) {
      res.status(404).json({ error: 'PORTAL_PROJECT_NOT_FOUND' });
      return;
    }
    res.json({ project });
  });

  // Protected site photo delivery (requires valid project ref+token OR authenticated project owner/staff)
  app.get('/api/v1/portal/photos/:photoKey', async (req: AuthenticatedRequest, res: Response) => {
    const photoKey = path.basename(String(req.params.photoKey));
    const ref = typeof req.query.ref === 'string' ? req.query.ref : '';
    const token = typeof req.query.token === 'string' ? req.query.token : '';

    let authorized = false;
    const projectWithPhoto = store
      .getProjects()
      .find(
        (p) =>
          p.logs.some((l) => l.photoKeys.includes(photoKey)) ||
          p.checkpoints.some((c) => c.photoKey === photoKey)
      );

    if (!projectWithPhoto) {
      res.status(404).json({ error: 'PHOTO_NOT_FOUND' });
      return;
    }

    if (ref && token && projectWithPhoto.reference === ref && safeTokenMatch(token, projectWithPhoto.publicPortalToken)) {
      authorized = true;
    } else {
      try {
        const decoded = await verifyBearer(req);
        if (decoded?.email_verified && decoded.email) {
          const staff = resolveStaffRole(decoded.email);
          if (staff || decoded.email.toLowerCase() === projectWithPhoto.clientEmail.toLowerCase()) {
            authorized = true;
          }
        }
      } catch {
        authorized = false;
      }
    }

    if (!authorized) {
      res.status(403).json({ error: 'PHOTO_ACCESS_DENIED' });
      return;
    }

    try {
      const fullPath = resolveConfinedUploadPath(photoKey, options.uploadBaseDir);
      if (!fs.existsSync(fullPath)) {
        res.status(404).json({ error: 'FILE_NOT_ON_DISK' });
        return;
      }
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.type(path.extname(fullPath));
      fs.createReadStream(fullPath).pipe(res);
    } catch {
      res.status(403).json({ error: 'PHOTO_ACCESS_DENIED' });
    }
  });

  // Authenticated Client (/api/v1/me/*) with strict ownership scoping
  app.get('/api/v1/me/projects', requireVerifiedUser(), (req: AuthenticatedRequest, res: Response) => {
    const email = req.auth?.email ?? '';
    const projects = store.getProjectsForClient(email);
    res.json({ projects, email });
  });

  app.get('/api/v1/me/projects/:id', requireVerifiedUser(), (req: AuthenticatedRequest, res: Response) => {
    const project = store.getProjectById(String(req.params.id));
    if (!project) {
      res.status(404).json({ error: 'PROJECT_NOT_FOUND' });
      return;
    }
    const email = req.auth?.email.toLowerCase() ?? '';
    const isStaff = req.auth?.staffRole && ['OWNER', 'ADMIN', 'PM'].includes(req.auth.staffRole);
    if (project.clientEmail.toLowerCase() !== email && !isStaff) {
      res.status(403).json({ error: 'FORBIDDEN_PROJECT_ACCESS' });
      return;
    }
    res.json({ project });
  });

  // Admin Diagnostic Chantier workspace endpoints
  app.get('/api/v1/admin/projects', requireAdmin(), (_req: AuthenticatedRequest, res: Response) => {
    res.json({ projects: store.getProjects() });
  });

  app.post(
    '/api/v1/admin/quotes/:id/convert',
    requireAdmin(['OWNER', 'ADMIN', 'PM', 'SALES']),
    (req: AuthenticatedRequest, res: Response) => {
      const project = store.convertQuoteToProject(String(req.params.id));
      if (!project) {
        res.status(404).json({ error: 'QUOTE_NOT_FOUND' });
        return;
      }
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'CONVERT_QUOTE_TO_PROJECT',
        entityType: 'DiagnosticProject',
        entityId: project.reference,
        summary: `Devis ${project.quoteReference} converti en projet ${project.reference}`,
      });
      res.status(201).json({ project });
    }
  );

  app.patch(
    '/api/v1/admin/projects/:id',
    requireAdmin(['OWNER', 'ADMIN', 'PM']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = UpdateDiagnosticProjectStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_PROJECT_UPDATE', issues: parsed.error.issues });
        return;
      }
      const existing = store.getProjectById(String(req.params.id));
      if (!existing) {
        res.status(404).json({ error: 'PROJECT_NOT_FOUND' });
        return;
      }

      const validatedMetres = existing.validatedMetres.map((m) =>
        parsed.data.verifiedMetreLineId && m.lineId === parsed.data.verifiedMetreLineId
          ? { ...m, verifiedOnSite: parsed.data.verifiedOnSite ?? !m.verifiedOnSite }
          : m
      );

      const saved = store.saveProject({
        ...existing,
        status: parsed.data.status ?? existing.status,
        validatedMetres,
        ...(parsed.data.trackingSteps !== undefined
          ? { trackingSteps: parsed.data.trackingSteps }
          : {}),
        ...(parsed.data.selectedMaterialSlugs !== undefined
          ? { selectedMaterialSlugs: parsed.data.selectedMaterialSlugs }
          : {}),
        ...(parsed.data.materialVisas !== undefined
          ? { materialVisas: parsed.data.materialVisas }
          : {}),
        ...(parsed.data.siteReserves !== undefined
          ? { siteReserves: parsed.data.siteReserves }
          : {}),
      });

      const summaryParts: string[] = [`Statut ${saved.status}`];
      if (parsed.data.trackingSteps !== undefined) {
        summaryParts.push('étapes de suivi mises à jour');
      }
      if (parsed.data.selectedMaterialSlugs !== undefined) {
        summaryParts.push(`${parsed.data.selectedMaterialSlugs.length} matériau(x) retenu(s)`);
      }
      if (parsed.data.materialVisas !== undefined) {
        summaryParts.push(`${parsed.data.materialVisas.length} visa(s) matériau`);
      }
      if (parsed.data.siteReserves !== undefined) {
        const openCount = parsed.data.siteReserves.filter((r) => r.status === 'open').length;
        summaryParts.push(`${parsed.data.siteReserves.length} réserve(s) (${openCount} ouverte(s))`);
      }

      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'UPDATE_DIAGNOSTIC_PROJECT',
        entityType: 'DiagnosticProject',
        entityId: saved.reference,
        summary: summaryParts.join(' · '),
      });
      res.json({ project: saved });
    }
  );

  app.post(
    '/api/v1/admin/projects/:id/milestones',
    requireAdmin(['OWNER', 'ADMIN', 'PM']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = CreateDiagnosticMilestoneSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_MILESTONE_INPUT', issues: parsed.error.issues });
        return;
      }
      const existing = store.getProjectById(String(req.params.id));
      if (!existing) {
        res.status(404).json({ error: 'PROJECT_NOT_FOUND' });
        return;
      }

      const nextMilestone = {
        id: `ms_${crypto.randomUUID().slice(0, 10)}`,
        lotId: parsed.data.lotId,
        titleFr: parsed.data.titleFr,
        titleAr: parsed.data.titleAr ?? parsed.data.titleFr,
        plannedStart: parsed.data.plannedStart,
        plannedEnd: parsed.data.plannedEnd,
        progressPercent: parsed.data.progressPercent,
        status: parsed.data.status,
        checklist: parsed.data.checklist,
      };
      const saved = store.saveProject({
        ...existing,
        milestones: [...existing.milestones, nextMilestone],
      });
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'CREATE_MILESTONE',
        entityType: 'DiagnosticProject',
        entityId: saved.reference,
        summary: `Jalon ajouté: ${nextMilestone.titleFr}`,
      });
      res.status(201).json({ project: saved });
    }
  );

  app.patch(
    '/api/v1/admin/projects/:id/milestones/:milestoneId',
    requireAdmin(['OWNER', 'ADMIN', 'PM']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = UpdateDiagnosticMilestoneSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_MILESTONE_UPDATE', issues: parsed.error.issues });
        return;
      }
      const existing = store.getProjectById(String(req.params.id));
      if (!existing) {
        res.status(404).json({ error: 'PROJECT_NOT_FOUND' });
        return;
      }
      const mId = String(req.params.milestoneId);
      const found = existing.milestones.some((m) => m.id === mId);
      if (!found) {
        res.status(404).json({ error: 'MILESTONE_NOT_FOUND' });
        return;
      }

      const updatedMilestones = existing.milestones.map((m) =>
        m.id === mId ? { ...m, ...parsed.data } : m
      );
      const saved = store.saveProject({ ...existing, milestones: updatedMilestones });
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'UPDATE_MILESTONE',
        entityType: 'DiagnosticProject',
        entityId: saved.reference,
        summary: `Jalon ${mId} mis à jour (avancement global ${saved.progressPercent}%)`,
      });
      res.json({ project: saved });
    }
  );

  registerDiagnosticSiteRoutes(app, store, {
    requireAdmin,
    uploadBaseDir: options.uploadBaseDir,
  });
}
