import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-quote-immutability-'));
const tmpStorePath = path.join(tmpDir, 'store.json');
const app = createApp({
  storePath: tmpStorePath,
  disableRateLimit: true,
  tokenVerifier: async () => ({
    uid: 'owner-uid',
    email: 'reda.hamioui@gmail.com',
    email_verified: true,
  }),
});

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Accepted quote immutability guard', () => {
  it('blocks financial/status/validity mutations on ACCEPTED quotes, allows explicit amendment transition, and preserves snapshot after catalog price change', async () => {
    const authHeader = 'Bearer test-owner-token';

    const createRes = await request(app)
      .post('/api/v1/quotes')
      .send({
        path: 'GUIDED',
        clientName: 'Nadia El Fassi',
        clientEmail: 'nadia@elfassi-immo.ma',
        clientPhone: '+212661112233',
        clientRole: 'PROMOTEUR',
        project: {
          projectNature: 'neuf',
          buildingType: 'residentiel',
          city: 'Rabat',
          surfaceM2: 200,
          floors: 1,
          buildings: 1,
          progressStage: 'plans_prets',
          supplyMode: 'SUPPLY_AND_LABOR',
        },
        lots: [
          { lotId: 'habillage_exterieur_facade', values: { surfaceFacade: 120, systemeFacade: 'alucobond_a2' } },
        ],
      });
    expect(createRes.status).toBe(201);
    const quoteId = createRes.body.receipt.id as string;
    const quoteRef = createRes.body.receipt.reference as string;

    // Accept the quote
    const acceptRes = await request(app)
      .patch(`/api/v1/admin/quotes/${quoteId}`)
      .set('Authorization', authHeader)
      .send({ status: 'ACCEPTED' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.quote.status).toBe('ACCEPTED');
    expect(acceptRes.body.quote.approvedSnapshot).toBeTruthy();
    expect(acceptRes.body.quote.approvedSnapshot.integrityHash).toMatch(/^[0-9a-f]{64}$/);
    expect(acceptRes.body.quote.approvedSnapshot.tvaRatePercent).toBe(20);
    expect(acceptRes.body.quote.approvedSnapshot.totalTtc).toBe(acceptRes.body.quote.totalTtc);

    const snapshotBefore = structuredClone(acceptRes.body.quote);
    const approvedSnapshotBefore = structuredClone(acceptRes.body.quote.approvedSnapshot);

    // Reject commercialAdjustmentPercent mutation (409)
    const adjRes = await request(app)
      .patch(`/api/v1/admin/quotes/${quoteId}`)
      .set('Authorization', authHeader)
      .send({ commercialAdjustmentPercent: 15 });
    expect(adjRes.status).toBe(409);
    expect(adjRes.body.error).toBe('QUOTE_IMMUTABLE');

    // Reject validityDays mutation (409)
    const valRes = await request(app)
      .patch(`/api/v1/admin/quotes/${quoteId}`)
      .set('Authorization', authHeader)
      .send({ validityDays: 90 });
    expect(valRes.status).toBe(409);
    expect(valRes.body.error).toBe('QUOTE_IMMUTABLE');

    // Reject status mutation away from ACCEPTED (409)
    const statusRes = await request(app)
      .patch(`/api/v1/admin/quotes/${quoteId}`)
      .set('Authorization', authHeader)
      .send({ status: 'REFUSED' });
    expect(statusRes.status).toBe(409);
    expect(statusRes.body.error).toBe('QUOTE_IMMUTABLE');

    // Reject amendment flag without parentQuoteRef (409)
    const badAmendRes = await request(app)
      .patch(`/api/v1/admin/quotes/${quoteId}`)
      .set('Authorization', authHeader)
      .send({ quoteKind: 'amendment' });
    expect(badAmendRes.status).toBe(409);
    expect(badAmendRes.body.error).toBe('QUOTE_IMMUTABLE');

    // Reject injecting internalLines via strict schema (400)
    const linesRes = await request(app)
      .patch(`/api/v1/admin/quotes/${quoteId}`)
      .set('Authorization', authHeader)
      .send({ internalLines: [] });
    expect(linesRes.status).toBe(400);

    // Change catalog ouvrage price and confirm accepted quote snapshot is unchanged
    const catalogRes = await request(app)
      .get('/api/v1/admin/catalog')
      .set('Authorization', authHeader);
    expect(catalogRes.status).toBe(200);
    const firstOuvrage = catalogRes.body.ouvrages?.[0];
    expect(firstOuvrage).toBeTruthy();

    const patchOuvrage = await request(app)
      .patch(`/api/v1/admin/ouvrages/${firstOuvrage.id}`)
      .set('Authorization', authHeader)
      .send({ internalUnitPrice: firstOuvrage.internalUnitPrice + 500 });
    expect(patchOuvrage.status).toBe(200);

    const quotesAfterCatalog = await request(app)
      .get('/api/v1/admin/quotes')
      .set('Authorization', authHeader);
    const quoteAfterCatalog = quotesAfterCatalog.body.quotes.find((q: { id: string }) => q.id === quoteId);
    expect(quoteAfterCatalog.subtotalHt).toBe(snapshotBefore.subtotalHt);
    expect(quoteAfterCatalog.tva).toBe(snapshotBefore.tva);
    expect(quoteAfterCatalog.totalTtc).toBe(snapshotBefore.totalTtc);
    expect(quoteAfterCatalog.internalLines).toEqual(snapshotBefore.internalLines);
    expect(quoteAfterCatalog.approvedSnapshot).toEqual(approvedSnapshotBefore);

    // Change public settings (legal mentions / decennale / TVA rate) and confirm public receipt still exposes frozen snapshot
    const initialDecennale = approvedSnapshotBefore.legalMentions?.decennale;
    const settingsRes = await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', authHeader)
      .send({
        tvaRatePercent: 10,
        decennale: 'Police Modifiée 999999',
        pdfFooterFr: 'Nouvelle mention modifiée après approbation',
      });
    expect(settingsRes.status).toBe(200);

    const publicReceiptRes = await request(app).get(
      `/api/v1/quotes/public/${quoteRef}?token=${createRes.body.receipt.publicToken}`
    );
    expect(publicReceiptRes.status).toBe(200);
    expect(publicReceiptRes.body.receipt.approvedSnapshot).toEqual(approvedSnapshotBefore);
    expect(publicReceiptRes.body.receipt.approvedSnapshot.tvaRatePercent).toBe(20);
    expect(publicReceiptRes.body.receipt.approvedSnapshot.legalMentions?.decennale).toBe(initialDecennale);
    expect(publicReceiptRes.body.receipt.approvedSnapshot.integrityHash).toMatch(/^[0-9a-f]{64}$/);

    // Allow explicit amendment transition via dedicated schema
    const amendTransitionRes = await request(app)
      .patch(`/api/v1/admin/quotes/${quoteId}`)
      .set('Authorization', authHeader)
      .send({ quoteKind: 'amendment', parentQuoteRef: quoteRef, internalNotes: 'Avenant validé' });
    expect(amendTransitionRes.status).toBe(200);
    expect(amendTransitionRes.body.quote.quoteKind).toBe('amendment');
    expect(amendTransitionRes.body.quote.parentQuoteRef).toBe(quoteRef);
    expect(amendTransitionRes.body.quote.subtotalHt).toBe(snapshotBefore.subtotalHt);
  });
});
