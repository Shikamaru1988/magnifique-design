import type { Express, Response } from 'express';
import {
  AdminMaterialInputSchema,
  AdminOuvrageUpdateSchema,
  AdminPartnerInputSchema,
  AdminRealizationInputSchema,
  AdminSettingsUpdateSchema,
  AdminUpdateLotSchema,
  AdminUpdateQuoteSchema,
} from '../../src/shared/schemas.ts';
import type { AdminQuoteRecord } from '../../src/shared/types.ts';
import {
  clearAdminSessionCookie,
  createAdminSessionCookieValue,
  requireAdmin as defaultRequireAdmin,
  setAdminSessionCookie,
  verifyAdminPasscode,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import type { StaffRole } from '../../src/shared/types.ts';
import type { RequestHandler } from 'express';
import { computeValidUntilIso, DEFAULT_QUOTE_VALIDITY_DAYS } from '../pricingEngine.ts';
import type { ServerDataStore } from '../store.ts';

export function registerAdminRoutes(
  app: Express,
  store: ServerDataStore,
  requireAdminOverride?: (allowedRoles?: StaffRole[]) => RequestHandler,
  options?: { passcodeLimiter?: RequestHandler }
): void {
  const requireAdmin = requireAdminOverride ?? defaultRequireAdmin;
  const passcodeLimiter: RequestHandler =
    options?.passcodeLimiter ?? ((_req, _res, next) => next());

  app.post(
    '/api/v1/admin/auth/passcode',
    passcodeLimiter,
    (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'private, no-store');
      const rawPasscode = req.body && typeof req.body === 'object' ? (req.body as { passcode?: unknown }).passcode : undefined;
      if (typeof rawPasscode !== 'string' || rawPasscode.trim().length === 0) {
        res.status(400).json({ error: 'INVALID_PASSCODE_INPUT', correlationId: req.correlationId });
        return;
      }

      if (!verifyAdminPasscode(rawPasscode.trim())) {
        console.warn(
          JSON.stringify({
            event: 'admin_passcode_rejected',
            correlationId: req.correlationId,
          })
        );
        res.status(401).json({ error: 'INVALID_PASSCODE', correlationId: req.correlationId });
        return;
      }

      const { token, payload } = createAdminSessionCookieValue('OWNER');
      setAdminSessionCookie(req, res, token);
      store.appendAuditLog({
        actorUid: payload.uid,
        actorEmail: payload.email,
        action: 'ADMIN_PASSCODE_LOGIN',
        entityType: 'Auth',
        entityId: payload.uid,
        summary: 'Connexion admin par mot de passe',
      });
      res.json({
        ok: true,
        auth: {
          uid: payload.uid,
          email: payload.email,
          emailVerified: true,
          role: payload.role,
          staffRole: payload.role,
          authMethod: 'passcode',
        },
      });
    }
  );

  app.post('/api/v1/admin/auth/logout', (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'private, no-store');
    clearAdminSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/v1/admin/me', requireAdmin(), (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({ auth: req.auth });
  });

  app.get('/api/v1/admin/quotes', requireAdmin(), (_req: AuthenticatedRequest, res: Response) => {
    res.json({ quotes: store.getQuotes() });
  });

  app.patch(
    '/api/v1/admin/quotes/:id',
    requireAdmin(['OWNER', 'ADMIN', 'PM', 'SALES']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = AdminUpdateQuoteSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_ADMIN_QUOTE_UPDATE', issues: parsed.error.issues });
        return;
      }

      const existing = store.getQuoteById(String(req.params.id));
      if (!existing) {
        res.status(404).json({ error: 'QUOTE_NOT_FOUND' });
        return;
      }

      const adj =
        parsed.data.commercialAdjustmentPercent ?? existing.commercialAdjustmentPercent;
      const multiplier = 1 + adj / 100;
      const baseSubtotal = existing.internalLines.reduce((acc, l) => acc + l.lineHt, 0);
      const subtotalHt = Math.round(baseSubtotal * multiplier * 100) / 100;
      const tva = Math.round(subtotalHt * 0.2 * 100) / 100;
      const totalTtc = Math.round((subtotalHt + tva) * 100) / 100;

      const nextQuoteKind = parsed.data.quoteKind ?? existing.quoteKind ?? 'initial';
      const nextParentRef =
        nextQuoteKind === 'amendment'
          ? (parsed.data.parentQuoteRef ?? existing.parentQuoteRef)?.trim() || undefined
          : undefined;
      const nextValidityDays =
        parsed.data.validityDays ?? existing.validityDays ?? DEFAULT_QUOTE_VALIDITY_DAYS;
      const nextValidUntil = computeValidUntilIso(existing.createdAt, nextValidityDays);

      const updated: AdminQuoteRecord = {
        ...existing,
        status: parsed.data.status ?? existing.status,
        internalNotes: parsed.data.internalNotes ?? existing.internalNotes,
        commercialAdjustmentPercent: adj,
        quoteKind: nextQuoteKind,
        ...(nextParentRef ? { parentQuoteRef: nextParentRef } : { parentQuoteRef: undefined }),
        validityDays: nextValidityDays,
        validUntil: nextValidUntil,
        subtotalHt,
        tva,
        totalTtc,
        estimate: {
          ...existing.estimate,
          validityDays: nextValidityDays,
        },
        updatedAt: new Date().toISOString(),
      };

      store.updateQuote(existing.id, updated);
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'UPDATE_QUOTE',
        entityType: 'Quote',
        entityId: existing.reference,
        summary: `Statut: ${updated.status} · Ajustement: ${adj}%`,
      });

      res.json({ quote: updated });
    }
  );

  app.get('/api/v1/admin/contacts', requireAdmin(), (_req: AuthenticatedRequest, res: Response) => {
    res.json({ contacts: store.getContacts() });
  });

  app.get('/api/v1/admin/catalog', requireAdmin(), (_req: AuthenticatedRequest, res: Response) => {
    res.json({ lots: store.getAllLots(), ouvrages: store.getOuvrages() });
  });

  app.patch(
    '/api/v1/admin/lots/:id',
    requireAdmin(['OWNER', 'ADMIN']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = AdminUpdateLotSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_LOT_UPDATE', issues: parsed.error.issues });
        return;
      }
      const updated = store.updateLot(String(req.params.id), parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'LOT_NOT_FOUND' });
        return;
      }
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'UPDATE_LOT',
        entityType: 'Lot',
        entityId: updated.id,
        summary: `Lot ${updated.nameFr} mis à jour (actif=${String(updated.active)})`,
      });
      res.json({ lot: updated });
    }
  );

  app.patch(
    '/api/v1/admin/ouvrages/:id',
    requireAdmin(['OWNER', 'ADMIN']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = AdminOuvrageUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_OUVRAGE_UPDATE', issues: parsed.error.issues });
        return;
      }
      const updated = store.updateOuvrage(String(req.params.id), parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'OUVRAGE_NOT_FOUND' });
        return;
      }
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'UPDATE_OUVRAGE',
        entityType: 'Ouvrage',
        entityId: updated.id,
        summary: `Ouvrage ${updated.code}: ${updated.internalUnitPrice} MAD (marge ${updated.marginPercent}%)`,
      });
      res.json({ ouvrage: updated });
    }
  );

  app.get(
    '/api/v1/admin/realizations',
    requireAdmin(),
    (_req: AuthenticatedRequest, res: Response) => {
      res.json({ realizations: store.getAllRealizations() });
    }
  );

  app.post(
    '/api/v1/admin/realizations',
    requireAdmin(['OWNER', 'ADMIN', 'PM']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = AdminRealizationInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_REALIZATION_INPUT', issues: parsed.error.issues });
        return;
      }
      const saved = store.upsertRealization(parsed.data);
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'UPSERT_REALIZATION',
        entityType: 'Realization',
        entityId: saved.id,
        summary: `Réalisation ${saved.titleFr} enregistrée`,
      });
      res.status(201).json({ realization: saved });
    }
  );

  app.delete(
    '/api/v1/admin/realizations/:id',
    requireAdmin(['OWNER', 'ADMIN']),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id);
      const removed = store.deleteRealization(id);
      if (!removed) {
        res.status(404).json({ error: 'REALIZATION_NOT_FOUND' });
        return;
      }
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'DELETE_REALIZATION',
        entityType: 'Realization',
        entityId: id,
        summary: `Réalisation ${id} supprimée`,
      });
      res.json({ deleted: true });
    }
  );

  app.patch(
    '/api/v1/admin/settings',
    requireAdmin(['OWNER', 'ADMIN']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = AdminSettingsUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_SETTINGS_UPDATE', issues: parsed.error.issues });
        return;
      }
      const updated = store.updateSettings(parsed.data);
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'UPDATE_SETTINGS',
        entityType: 'Settings',
        entityId: 'public',
        summary: `Paramètres CMS mis à jour (${updated.brandName})`,
      });
      res.json({ settings: updated });
    }
  );

  app.get('/api/v1/admin/audit-log', requireAdmin(), (_req: AuthenticatedRequest, res: Response) => {
    res.json({ logs: store.getAuditLogs() });
  });

  app.get('/api/v1/admin/materials', requireAdmin(), (_req: AuthenticatedRequest, res: Response) => {
    res.json({ materials: store.getAllMaterials() });
  });

  app.post(
    '/api/v1/admin/materials',
    requireAdmin(['OWNER', 'ADMIN', 'PM']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = AdminMaterialInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_MATERIAL_INPUT', issues: parsed.error.issues });
        return;
      }
      const saved = store.upsertMaterial(parsed.data);
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'UPSERT_MATERIAL',
        entityType: 'Material',
        entityId: saved.id,
        summary: `Matériau ${saved.nameFr} enregistré`,
      });
      res.status(201).json({ material: saved });
    }
  );

  app.delete(
    '/api/v1/admin/materials/:id',
    requireAdmin(['OWNER', 'ADMIN']),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id);
      const removed = store.deleteMaterial(id);
      if (!removed) {
        res.status(404).json({ error: 'MATERIAL_NOT_FOUND' });
        return;
      }
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'DELETE_MATERIAL',
        entityType: 'Material',
        entityId: id,
        summary: `Matériau ${id} supprimé`,
      });
      res.json({ deleted: true });
    }
  );

  app.get('/api/v1/admin/partners', requireAdmin(), (_req: AuthenticatedRequest, res: Response) => {
    res.json({ partners: store.getAllPartners() });
  });

  app.post(
    '/api/v1/admin/partners',
    requireAdmin(['OWNER', 'ADMIN', 'PM']),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = AdminPartnerInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'INVALID_PARTNER_INPUT', issues: parsed.error.issues });
        return;
      }
      const saved = store.upsertPartner(parsed.data);
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'UPSERT_PARTNER',
        entityType: 'Partner',
        entityId: saved.id,
        summary: `Partenaire ${saved.name} enregistré`,
      });
      res.status(201).json({ partner: saved });
    }
  );

  app.delete(
    '/api/v1/admin/partners/:id',
    requireAdmin(['OWNER', 'ADMIN']),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id);
      const removed = store.deletePartner(id);
      if (!removed) {
        res.status(404).json({ error: 'PARTNER_NOT_FOUND' });
        return;
      }
      store.appendAuditLog({
        actorUid: req.auth?.uid ?? '',
        actorEmail: req.auth?.email ?? '',
        action: 'DELETE_PARTNER',
        entityType: 'Partner',
        entityId: id,
        summary: `Partenaire ${id} supprimé`,
      });
      res.json({ deleted: true });
    }
  );
}

