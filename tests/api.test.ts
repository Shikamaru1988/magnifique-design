import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';
import { injectSeoIntoHtml } from '../apps/api/seo.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'magnifique-test-'));
const tmpStorePath = path.join(tmpDir, 'store.json');
const app = createApp({ storePath: tmpStorePath, disableRateLimit: true });

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('API & SEO integration tests', () => {
  it('serves health check and public lots without internal pricing fields', async () => {
    const healthRes = await request(app).get('/api/v1/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    const lotsRes = await request(app).get('/api/v1/lots');
    expect(lotsRes.status).toBe(200);
    expect(lotsRes.body.lots).toHaveLength(11);

    const payloadText = JSON.stringify(lotsRes.body);
    expect(payloadText).not.toContain('internalUnitPrice');
    expect(payloadText).not.toContain('marginPercent');
  });

  it('computes server estimate, saves/resumes draft, submits sequential quote MD-YYYY-NNNN, and protects admin routes', async () => {
    const project = {
      projectNature: 'construction_neuve',
      buildingType: 'immeuble_residentiel',
      city: 'Oujda',
      surfaceM2: 450,
      floors: 4,
      buildings: 1,
      progressStage: 'gros_oeuvre_en_cours',
      supplyMode: 'SUPPLY_AND_LABOR',
    };

    const estRes = await request(app)
      .post('/api/v1/quotes/estimate')
      .send({
        project,
        lots: [{ lotId: 'peinture', values: { surfaceMurs: 300, surfacePlafonds: 120, finition: 'satinee_lavable' } }],
      });
    expect(estRes.status).toBe(200);
    expect(estRes.body.estimate.publicMinHt).toBeGreaterThan(0);
    expect(estRes.body.estimate.publicMaxHt).toBeGreaterThanOrEqual(estRes.body.estimate.publicMinHt);
    expect(JSON.stringify(estRes.body)).not.toContain('internalUnitPrice');

    const draftRes = await request(app)
      .post('/api/v1/quotes/draft')
      .send({
        step: 3,
        project,
        selectedLotIds: ['peinture'],
        lotValues: { peinture: { surfaceMurs: 300 } },
      });
    expect(draftRes.status).toBe(200);
    const token = draftRes.body.token as string;
    expect(token.length).toBeGreaterThan(10);

    const loadRes = await request(app).get(`/api/v1/quotes/draft/${token}`);
    expect(loadRes.status).toBe(200);
    expect(loadRes.body.draft.step).toBe(3);

    const submitRes = await request(app)
      .post('/api/v1/quotes')
      .send({
        path: 'GUIDED',
        clientName: 'Youssef Tazi',
        clientEmail: 'youssef@tazi-btp.ma',
        clientPhone: '+212661998877',
        clientCompany: 'Tazi Promotion',
        clientRole: 'PROMOTEUR',
        project,
        lots: [{ lotId: 'peinture', values: { surfaceMurs: 300, surfacePlafonds: 120, finition: 'satinee_lavable' } }],
        draftToken: token,
      });
    expect(submitRes.status).toBe(201);
    expect(submitRes.body.receipt.reference).toMatch(/^MD-\d{4}-0001$/);
    expect(submitRes.body.receipt.publicToken).toBeTruthy();

    const receiptRes = await request(app).get(
      `/api/v1/quotes/public/${submitRes.body.receipt.reference}?token=${submitRes.body.receipt.publicToken}`
    );
    expect(receiptRes.status).toBe(200);
    expect(receiptRes.body.receipt.clientName).toBe('Youssef Tazi');

    const deniedReceipt = await request(app).get(
      `/api/v1/quotes/public/${submitRes.body.receipt.reference}?token=wrong-token`
    );
    expect(deniedReceipt.status).toBe(404);

    // Admin endpoints must reject unauthenticated callers with 401
    const adminQuotesRes = await request(app).get('/api/v1/admin/quotes');
    expect(adminQuotesRes.status).toBe(401);
  });

  it('serves robots.txt, sitemap.xml, and route-specific SEO tags in HTML', async () => {
    const robots = await request(app).get('/robots.txt');
    expect(robots.status).toBe(200);
    expect(robots.text).toContain('Disallow: /admin');
    expect(robots.text).toContain('Sitemap:');

    const sitemap = await request(app).get('/sitemap.xml');
    expect(sitemap.status).toBe(200);
    expect(sitemap.text).toContain('/expertises/peinture');
    expect(sitemap.text).toContain('/configurateur');

    const baseHtml =
      '<html><head><title>Placeholder</title><meta name="description" content="Placeholder" /></head><body></body></html>';
    const injected = injectSeoIntoHtml(baseHtml, '/configurateur', 'https://magnifiquedesign.ma');
    expect(injected).toContain('Devis Instantané');
    expect(injected).toContain('application/ld+json');
    expect(injected).toContain('hreflang="ar"');
  });

  it('serves façade materials library, filters by category, exposes partners, and protects admin routes', async () => {
    const matsRes = await request(app).get('/api/v1/materials');
    expect(matsRes.status).toBe(200);
    expect(matsRes.body.materials.length).toBeGreaterThanOrEqual(5);

    const aluRes = await request(app).get('/api/v1/materials?category=alucobond');
    expect(aluRes.status).toBe(200);
    expect(aluRes.body.materials).toHaveLength(2);

    const detailRes = await request(app).get('/api/v1/materials/mur-rideau-aluminium-en-13830');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.material.standards).toContain('EN 13830');

    const partnersRes = await request(app).get('/api/v1/partners');
    expect(partnersRes.status).toBe(200);
    expect(partnersRes.body.partners.length).toBeGreaterThanOrEqual(4);

    const unauthMats = await request(app).get('/api/v1/admin/materials');
    expect(unauthMats.status).toBe(401);
    const unauthPartners = await request(app).get('/api/v1/admin/partners');
    expect(unauthPartners.status).toBe(401);
  });

  it('enforces parentQuoteRef for amendment quotes and persists validityDays / validUntil', async () => {
    const basePayload = {
      path: 'GUIDED',
      clientName: 'Amine Benali',
      clientEmail: 'amine@benali-arch.ma',
      clientPhone: '+212661223344',
      clientRole: 'ARCHITECTE',
      project: {
        projectNature: 'renovation',
        buildingType: 'bureaux',
        city: 'Casablanca',
        surfaceM2: 300,
        floors: 2,
        buildings: 1,
        progressStage: 'plans_prets',
        supplyMode: 'SUPPLY_AND_LABOR',
        exposureZone: 'coastal_saline',
        retentionGuaranteePercent: 7,
      },
      lots: [
        { lotId: 'habillage_exterieur_facade', values: { surfaceFacade: 150, systemeFacade: 'alucobond_a2' } },
      ],
    };

    const missingParent = await request(app)
      .post('/api/v1/quotes')
      .send({ ...basePayload, quoteKind: 'amendment', validityDays: 45 });
    expect(missingParent.status).toBe(400);
    expect(missingParent.body.error).toBe('PARENT_QUOTE_REF_REQUIRED');

    const validAmendment = await request(app)
      .post('/api/v1/quotes')
      .send({
        ...basePayload,
        quoteKind: 'amendment',
        parentQuoteRef: 'MD-2026-0001',
        validityDays: 45,
      });
    expect(validAmendment.status).toBe(201);
    expect(validAmendment.body.receipt.quoteKind).toBe('amendment');
    expect(validAmendment.body.receipt.parentQuoteRef).toBe('MD-2026-0001');
    expect(validAmendment.body.receipt.validityDays).toBe(45);
    expect(validAmendment.body.receipt.validUntil).toBeTruthy();

    const fetched = await request(app).get(
      `/api/v1/quotes/public/${validAmendment.body.receipt.reference}?token=${validAmendment.body.receipt.publicToken}`
    );
    expect(fetched.status).toBe(200);
    expect(fetched.body.receipt.quoteKind).toBe('amendment');
    expect(fetched.body.receipt.parentQuoteRef).toBe('MD-2026-0001');
    expect(fetched.body.receipt.validityDays).toBe(45);
    expect(fetched.body.receipt.validUntil).toBeTruthy();
  });
});

