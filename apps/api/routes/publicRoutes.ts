import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import {
  ContactRequestSchema,
  EstimateRequestSchema,
  LotSlugEnum,
  NewsletterRequestSchema,
  QuoteDraftSchema,
  SubmitQuoteRequestSchema,
} from '../../../packages/shared/schemas.ts';
import type { AdminQuoteRecord, SubmittedQuoteReceipt } from '../../../packages/shared/types.ts';
import { sendApiError } from '../middleware/errorResponse.ts';
import {
  computePublicEstimate,
  computeValidUntilIso,
  DEFAULT_QUOTE_VALIDITY_DAYS,
} from '../services/pricingEngine.ts';
import { createQuoteFromSubmission } from '../services/quoteService.ts';
import type { ServerDataStore } from '../stores/store.ts';

export function registerPublicRoutes(
  app: Express,
  store: ServerDataStore,
  limiters: { estimateLimiter: RequestHandler; submitLimiter: RequestHandler }
): void {
  const { estimateLimiter, submitLimiter } = limiters;

  app.get('/api/v1/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'magnifique-design', timestamp: new Date().toISOString() });
  });

  app.get('/api/v1/ready', (_req: Request, res: Response) => {
    try {
      store.getPublicSettings();
      if (store.driver === 'json') {
        const dataDir = process.env.VERCEL
          ? path.join(os.tmpdir(), 'magnifique-design-data')
          : path.resolve(process.cwd(), '.data');
        fs.accessSync(dataDir, fs.constants.R_OK | fs.constants.W_OK);
      }
      res.json({
        status: 'ready',
        service: 'magnifique-design',
        storageDriver: store.driver,
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({ status: 'not_ready', service: 'magnifique-design' });
    }
  });

  const setPublicCache = (res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  };

  app.get('/api/v1/lots', (_req: Request, res: Response) => {
    setPublicCache(res);
    res.json({ lots: store.getPublicLots() });
  });

  app.get('/api/v1/lots/:slug', (req: Request, res: Response) => {
    const lot = store.getPublicLotBySlug(String(req.params.slug));
    if (!lot) {
      sendApiError(res, 404, 'LOT_NOT_FOUND');
      return;
    }
    setPublicCache(res);
    res.json({ lot });
  });

  app.get('/api/v1/realizations', (req: Request, res: Response) => {
    const market = typeof req.query.market === 'string' ? req.query.market : undefined;
    const city = typeof req.query.city === 'string' ? req.query.city : undefined;
    const lotId = typeof req.query.lot === 'string' ? req.query.lot : undefined;

    let items = store.getPublicRealizations();
    if (market === 'PUBLIC' || market === 'PRIVATE') {
      items = items.filter((item) => item.marketType === market);
    }
    if (city && city !== 'ALL') {
      items = items.filter((item) => item.city.toLowerCase() === city.toLowerCase());
    }
    if (lotId && lotId !== 'ALL') {
      const parsedLot = LotSlugEnum.safeParse(lotId);
      items = parsedLot.success
        ? items.filter((item) => item.lotIds.includes(parsedLot.data))
        : [];
    }
    setPublicCache(res);
    res.json({ realizations: items });
  });

  app.get('/api/v1/settings/public', (_req: Request, res: Response) => {
    setPublicCache(res);
    res.json({ settings: store.getPublicSettings() });
  });

  app.get('/api/v1/materials', (req: Request, res: Response) => {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    let items = store.getPublicMaterials();
    if (category && category !== 'ALL') {
      items = items.filter((item) => item.category === category);
    }
    setPublicCache(res);
    res.json({ materials: items });
  });

  app.get('/api/v1/materials/:slug', (req: Request, res: Response) => {
    const material = store.getPublicMaterialBySlug(String(req.params.slug));
    if (!material) {
      sendApiError(res, 404, 'MATERIAL_NOT_FOUND');
      return;
    }
    setPublicCache(res);
    res.json({ material });
  });

  app.get('/api/v1/partners', (_req: Request, res: Response) => {
    setPublicCache(res);
    res.json({ partners: store.getPublicPartners() });
  });

  app.post('/api/v1/quotes/estimate', estimateLimiter, (req: Request, res: Response) => {
    const parsed = EstimateRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendApiError(res, 400, 'INVALID_ESTIMATE_INPUT', { issues: parsed.error.issues });
      return;
    }

    const estimate = computePublicEstimate({
      project: parsed.data.project,
      selectedLots: parsed.data.lots,
      lotsCatalog: store.getPublicLots(),
      ouvragesCatalog: store.getOuvrages(),
      path: parsed.data.path ?? 'GUIDED',
    });

    res.json({ estimate });
  });

  app.post('/api/v1/quotes/draft', estimateLimiter, (req: Request, res: Response) => {
    const parsed = QuoteDraftSchema.safeParse(req.body);
    if (!parsed.success) {
      sendApiError(res, 400, 'INVALID_DRAFT_INPUT', { issues: parsed.error.issues });
      return;
    }
    const saved = store.upsertDraft(parsed.data);
    res.json({ token: saved.token, updatedAt: saved.updatedAt });
  });

  app.get('/api/v1/quotes/draft/:token', (req: Request, res: Response) => {
    const draft = store.getDraft(String(req.params.token));
    if (!draft) {
      sendApiError(res, 404, 'DRAFT_NOT_FOUND');
      return;
    }
    res.json({ draft });
  });

  app.post('/api/v1/quotes', submitLimiter, (req: Request, res: Response) => {
    const parsed = SubmitQuoteRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendApiError(res, 400, 'INVALID_QUOTE_INPUT', { issues: parsed.error.issues });
      return;
    }

    const created = createQuoteFromSubmission(store, parsed.data);
    if (!created.ok) {
      sendApiError(res, created.status, created.error);
      return;
    }

    res.status(201).json({ receipt: created.receipt });
  });

  app.get('/api/v1/quotes/public/:reference', (req: Request, res: Response) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const record = store.getPublicQuoteByReference(String(req.params.reference), token);
    if (!record) {
      sendApiError(res, 404, 'QUOTE_NOT_FOUND');
      return;
    }

    const receipt: SubmittedQuoteReceipt = {
      id: record.id,
      reference: record.reference,
      publicToken: record.publicToken,
      path: record.path,
      tier: record.tier,
      status: record.status,
      quoteKind: record.quoteKind ?? 'initial',
      parentQuoteRef: record.parentQuoteRef,
      validityDays: record.validityDays ?? DEFAULT_QUOTE_VALIDITY_DAYS,
      validUntil:
        record.validUntil ??
        computeValidUntilIso(record.createdAt, record.validityDays ?? DEFAULT_QUOTE_VALIDITY_DAYS),
      clientName: record.clientName,
      clientEmail: record.clientEmail,
      clientPhone: record.clientPhone,
      clientCompany: record.clientCompany,
      clientRole: record.clientRole,
      project: record.project,
      estimate: record.estimate,
      ...(record.approvedSnapshot ? { approvedSnapshot: record.approvedSnapshot } : {}),
      createdAt: record.createdAt,
    };

    res.json({ receipt });
  });

  app.post('/api/v1/contact', submitLimiter, (req: Request, res: Response) => {
    const parsed = ContactRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendApiError(res, 400, 'INVALID_CONTACT_INPUT', { issues: parsed.error.issues });
      return;
    }
    const lead = store.addContact(parsed.data);
    res.status(201).json({ id: lead.id, createdAt: lead.createdAt });
  });

  app.post('/api/v1/newsletter', submitLimiter, (req: Request, res: Response) => {
    const parsed = NewsletterRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      sendApiError(res, 400, 'INVALID_NEWSLETTER_INPUT', { issues: parsed.error.issues });
      return;
    }
    const sub = store.addNewsletter(parsed.data.email, parsed.data.locale);
    res.status(201).json({ id: sub.id });
  });
}
