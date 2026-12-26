import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';
import {
  reloadStaffAllowlistFromEnv,
  setStaffAllowlist,
} from '../apps/api/middleware/auth.ts';
import type { DocumentExtractionResult } from '../packages/shared/types.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-mvp-accept-'));
const tmpStorePath = path.join(tmpDir, 'store.json');
const tmpUploadDir = path.join(tmpDir, 'uploads');

const stubAnalyzer = async (): Promise<DocumentExtractionResult> => ({
  detectedProject: {},
  detectedLots: [],
  lineItems: [],
  dxfSummaries: [],
  missingDocsFr: [],
  missingDocsAr: [],
  clarificationsFr: [],
  clarificationsAr: [],
  overallConfidence: 90,
  modelUsed: 'stub',
  latencyMs: 1,
});

function buildApp() {
  return createApp({
    storePath: tmpStorePath,
    uploadBaseDir: tmpUploadDir,
    disableRateLimit: true,
    documentAnalyzer: stubAnalyzer,
    tokenVerifier: async (token) => {
      if (token === 'owner-token') {
        return { uid: 'u-owner', email: 'owner@test.ma', email_verified: true };
      }
      if (token === 'sales-token') {
        return { uid: 'u-sales', email: 'sales@test.ma', email_verified: true };
      }
      if (token === 'other-client-token') {
        return { uid: 'u-other', email: 'intruder@test.ma', email_verified: true };
      }
      throw new Error('INVALID_TOKEN');
    },
  });
}

afterAll(() => {
  reloadStaffAllowlistFromEnv();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('MVP acceptance integration tests', () => {
  it('(1) preserves JSON records and uploaded files across store restart', async () => {
    setStaffAllowlist([
      { email: 'owner@test.ma', role: 'OWNER' },
      { email: 'sales@test.ma', role: 'SALES' },
    ]);

    const app1 = buildApp();
    const nlRes = await request(app1)
      .post('/api/v1/newsletter')
      .send({ email: 'restart-check@test.ma', locale: 'fr' });
    expect(nlRes.status).toBe(201);
    const subId = nlRes.body.id as string;

    const quoteRes = await request(app1)
      .post('/api/v1/quotes')
      .send({
        path: 'GUIDED',
        clientName: 'Youssef Restart',
        clientEmail: 'youssef@test.ma',
        clientPhone: '+212661001122',
        clientRole: 'PROMOTEUR',
        project: {
          projectNature: 'neuf',
          buildingType: 'residentiel',
          city: 'Casablanca',
          surfaceM2: 180,
          floors: 1,
          buildings: 1,
          progressStage: 'plans_prets',
          supplyMode: 'SUPPLY_AND_LABOR',
        },
        lots: [
          { lotId: 'habillage_exterieur_facade', values: { surfaceFacade: 100, systemeFacade: 'alucobond_a2' } },
        ],
      });
    expect(quoteRes.status).toBe(201);
    const quoteId = quoteRes.body.receipt.id as string;

    const uploadRes = await request(app1)
      .post('/api/v1/documents/upload')
      .attach('files', Buffer.from('%PDF-1.4\n%restart\n'), {
        filename: 'restart.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadRes.status).toBe(202);
    const docId = uploadRes.body.documents[0].id as string;
    const docSha = uploadRes.body.documents[0].sha256 as string;

    // Simulate restart by creating a brand new app & JsonDataStore from the same files
    const app2 = buildApp();
    const quotesAfter = await request(app2)
      .get('/api/v1/admin/quotes')
      .set('Authorization', 'Bearer owner-token');
    expect(quotesAfter.status).toBe(200);
    expect(quotesAfter.body.quotes.some((q: { id: string }) => q.id === quoteId)).toBe(true);

    const storeJson = JSON.parse(fs.readFileSync(tmpStorePath, 'utf-8'));
    expect(
      (storeJson.newsletter ?? []).some(
        (s: { id: string; email: string }) => s.id === subId && s.email === 'restart-check@test.ma'
      )
    ).toBe(true);

    const docsAfter = await request(app2)
      .get('/api/v1/admin/documents')
      .set('Authorization', 'Bearer owner-token');
    expect(docsAfter.status).toBe(200);
    const foundDoc = docsAfter.body.documents.find((d: { id: string }) => d.id === docId);
    expect(foundDoc).toBeTruthy();
    expect(foundDoc.sha256).toBe(docSha);

    const dlAfter = await request(app2)
      .get(`/api/v1/admin/documents/${docId}/download`)
      .set('Authorization', 'Bearer owner-token');
    expect(dlAfter.status).toBe(200);
  });

  it('(2) preserves approved quote snapshot after catalog price change', async () => {
    setStaffAllowlist([{ email: 'owner@test.ma', role: 'OWNER' }]);
    const app = buildApp();

    const quoteRes = await request(app)
      .post('/api/v1/quotes')
      .send({
        path: 'GUIDED',
        clientName: 'Salma Snapshot',
        clientEmail: 'salma@test.ma',
        clientPhone: '+212661334455',
        clientRole: 'ARCHITECTE',
        project: {
          projectNature: 'neuf',
          buildingType: 'bureaux',
          city: 'Rabat',
          surfaceM2: 200,
          floors: 1,
          buildings: 1,
          progressStage: 'plans_prets',
          supplyMode: 'SUPPLY_AND_LABOR',
        },
        lots: [
          { lotId: 'habillage_exterieur_facade', values: { surfaceFacade: 100, systemeFacade: 'alucobond_a2' } },
        ],
      });
    const quoteId = quoteRes.body.receipt.id as string;

    const acceptRes = await request(app)
      .patch(`/api/v1/admin/quotes/${quoteId}`)
      .set('Authorization', 'Bearer owner-token')
      .send({ status: 'ACCEPTED' });
    expect(acceptRes.status).toBe(200);
    const frozenSnapshot = structuredClone(acceptRes.body.quote.approvedSnapshot);
    const frozenLines = structuredClone(acceptRes.body.quote.internalLines);

    // Mutate catalog ouvrage price
    const catalogRes = await request(app)
      .get('/api/v1/admin/catalog')
      .set('Authorization', 'Bearer owner-token');
    const firstOuvrage = catalogRes.body.ouvrages[0];
    const patchRes = await request(app)
      .patch(`/api/v1/admin/ouvrages/${firstOuvrage.id}`)
      .set('Authorization', 'Bearer owner-token')
      .send({ internalUnitPrice: firstOuvrage.internalUnitPrice + 999 });
    expect(patchRes.status).toBe(200);

    // Verify accepted quote snapshot and lines are unchanged
    const quotesRes = await request(app)
      .get('/api/v1/admin/quotes')
      .set('Authorization', 'Bearer owner-token');
    const quote = quotesRes.body.quotes.find((q: { id: string }) => q.id === quoteId);
    expect(quote.approvedSnapshot).toEqual(frozenSnapshot);
    expect(quote.internalLines).toEqual(frozenLines);

    // Verify direct modification is blocked with 409
    const rejectRes = await request(app)
      .patch(`/api/v1/admin/quotes/${quoteId}`)
      .set('Authorization', 'Bearer owner-token')
      .send({ commercialAdjustmentPercent: 25 });
    expect(rejectRes.status).toBe(409);
    expect(rejectRes.body.error).toBe('QUOTE_IMMUTABLE');
  });

  it('(3) blocks unauthorized and wrong-role access to admin documents and portal photos', async () => {
    setStaffAllowlist([
      { email: 'owner@test.ma', role: 'OWNER' },
      { email: 'sales@test.ma', role: 'SALES' },
    ]);
    const app = buildApp();

    // Seed one document and one project with a photo
    const uploadRes = await request(app)
      .post('/api/v1/documents/upload')
      .attach('files', Buffer.from('%PDF-1.4\n%rbac\n'), {
        filename: 'rbac.pdf',
        contentType: 'application/pdf',
      });
    const docId = uploadRes.body.documents[0].id as string;

    // Unauthenticated document download / reparse -> 401
    expect((await request(app).get(`/api/v1/admin/documents/${docId}/download`)).status).toBe(401);
    expect((await request(app).post(`/api/v1/admin/documents/${docId}/parse`)).status).toBe(401);

    // Wrong role (SALES not in OWNER/ADMIN/PM) -> 403
    expect(
      (
        await request(app)
          .get(`/api/v1/admin/documents/${docId}/download`)
          .set('Authorization', 'Bearer sales-token')
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/v1/admin/documents/${docId}/parse`)
          .set('Authorization', 'Bearer sales-token')
      ).status
    ).toBe(403);

    // Create project + site log photo
    const quoteRes = await request(app)
      .post('/api/v1/quotes')
      .send({
        path: 'GUIDED',
        clientName: 'Client Portal',
        clientEmail: 'client-owner@test.ma',
        clientPhone: '+212661556677',
        clientRole: 'PROMOTEUR',
        project: {
          projectNature: 'neuf',
          buildingType: 'residentiel',
          city: 'Casablanca',
          surfaceM2: 120,
          floors: 1,
          buildings: 1,
          progressStage: 'plans_prets',
          supplyMode: 'SUPPLY_AND_LABOR',
        },
        lots: [
          { lotId: 'habillage_exterieur_facade', values: { surfaceFacade: 60, systemeFacade: 'alucobond_a2' } },
        ],
      });
    const projRes = await request(app)
      .post(`/api/v1/admin/quotes/${quoteRes.body.receipt.id}/convert`)
      .set('Authorization', 'Bearer owner-token');
    const pngBuf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const logRes = await request(app)
      .post(`/api/v1/admin/projects/${projRes.body.project.id}/logs`)
      .set('Authorization', 'Bearer owner-token')
      .field('logDate', '2026-12-25')
      .field('weather', 'Clair')
      .field('notes', 'Photo RBAC')
      .attach('photos', pngBuf, { filename: 'rbac.png', contentType: 'image/png' });
    const photoKey = logRes.body.project.logs[0].photoKeys[0] as string;

    // Unauthenticated, invalid token, and wrong client -> 403
    expect((await request(app).get(`/api/v1/portal/photos/${photoKey}`)).status).toBe(403);
    expect(
      (
        await request(app).get(
          `/api/v1/portal/photos/${photoKey}?ref=${projRes.body.project.reference}&token=bad-token`
        )
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .get(`/api/v1/portal/photos/${photoKey}`)
          .set('Authorization', 'Bearer other-client-token')
      ).status
    ).toBe(403);
  });
});
