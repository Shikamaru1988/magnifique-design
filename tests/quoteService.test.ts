import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { TVA_RATE } from '../apps/api/services/pricingEngine.ts';
import {
  applyAdminQuoteUpdate,
  buildApprovedQuoteSnapshot,
  createQuoteFromSubmission,
} from '../apps/api/services/quoteService.ts';
import { createDataStoreSync } from '../apps/api/stores/store.ts';
import { DEFAULT_PUBLIC_SETTINGS } from '../packages/shared/catalogData.ts';
import type { AdminQuoteRecord } from '../packages/shared/types.ts';

function makeQuote(overrides?: Partial<AdminQuoteRecord>): AdminQuoteRecord {
  const now = '2026-12-25T10:00:00.000Z';
  return {
    id: 'qt_unit_1',
    reference: 'MD-2026-0099',
    publicToken: 'tok_unit_99',
    path: 'GUIDED',
    tier: 'L1',
    status: 'NEW',
    quoteKind: 'initial',
    validityDays: 30,
    validUntil: '2027-01-24T10:00:00.000Z',
    clientName: 'Client Unit',
    clientEmail: 'client@unit.ma',
    clientPhone: '+212661000000',
    clientRole: 'PROMOTEUR',
    project: {
      projectNature: 'neuf',
      buildingType: 'residentiel',
      city: 'Oujda',
      surfaceM2: 100,
      floors: 1,
      buildings: 1,
      progressStage: 'plans_prets',
      supplyMode: 'SUPPLY_AND_LABOR',
    },
    estimate: {
      tier: 'L1',
      reviewHours: 24,
      validityDays: 30,
      supplyMode: 'SUPPLY_AND_LABOR',
      laborOnlyMultiplier: 0.55,
      publicMinHt: 900,
      publicMaxHt: 1100,
      tvaMin: 180,
      tvaMax: 220,
      totalMinTtc: 1080,
      totalMaxTtc: 1320,
      eurMinTtc: 100,
      eurMaxTtc: 122,
      lines: [],
    },
    subtotalHt: 1000,
    tva: 200,
    totalTtc: 1200,
    internalNotes: '',
    commercialAdjustmentPercent: 0,
    internalLines: [
      {
        lineId: 'l1',
        lotId: 'habillage_exterieur_facade',
        designationFr: 'Façade Alucobond',
        quantity: 10,
        unit: 'm2',
        unitPriceHt: 100,
        lineHt: 1000,
        supplyMode: 'SUPPLY_AND_LABOR',
      },
    ],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('quoteService unit tests', () => {
  it('recalculates HT/TVA/TTC using TVA_RATE on commercialAdjustmentPercent update', () => {
    const existing = makeQuote();
    const res = applyAdminQuoteUpdate(existing, { commercialAdjustmentPercent: 10 }, { commercialAdjustmentPercent: 10 });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.updated.subtotalHt).toBe(1100);
    expect(res.updated.tva).toBe(Math.round(1100 * TVA_RATE * 100) / 100);
    expect(res.updated.totalTtc).toBe(1320);
  });

  it('freezes approvedSnapshot with legal mentions (including decennale) on ACCEPTED transition', () => {
    const settings = { ...DEFAULT_PUBLIC_SETTINGS, decennale: 'DEC-2026-42' };
    const existing = makeQuote();
    const res = applyAdminQuoteUpdate(existing, { status: 'ACCEPTED' }, { status: 'ACCEPTED' }, settings);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.updated.approvedSnapshot).toBeTruthy();
    expect(res.updated.approvedSnapshot?.legalMentions.decennale).toBe('DEC-2026-42');
    expect(res.updated.approvedSnapshot?.integrityHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('rejects locked mutations on ACCEPTED quote with 409 QUOTE_IMMUTABLE', () => {
    const accepted = makeQuote({
      status: 'ACCEPTED',
      approvedSnapshot: buildApprovedQuoteSnapshot(makeQuote({ status: 'ACCEPTED' }), DEFAULT_PUBLIC_SETTINGS),
    });
    const res = applyAdminQuoteUpdate(accepted, { commercialAdjustmentPercent: 5 }, { commercialAdjustmentPercent: 5 });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.status).toBe(409);
    expect(res.error).toBe('QUOTE_IMMUTABLE');
  });

  it('allows explicit amendment transition while preserving existing approvedSnapshot', () => {
    const snap = buildApprovedQuoteSnapshot(makeQuote({ status: 'ACCEPTED' }), DEFAULT_PUBLIC_SETTINGS);
    const accepted = makeQuote({ status: 'ACCEPTED', approvedSnapshot: snap });
    const body = { quoteKind: 'amendment' as const, parentQuoteRef: 'MD-2026-0099', internalNotes: 'Avenant' };
    const res = applyAdminQuoteUpdate(accepted, body, body, DEFAULT_PUBLIC_SETTINGS);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.updated.quoteKind).toBe('amendment');
    expect(res.updated.parentQuoteRef).toBe('MD-2026-0099');
    expect(res.updated.approvedSnapshot).toEqual(snap);
  });

  it('rejects amendment creation without parentQuoteRef and creates sequential MD-YYYY-NNNN quote', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'md-quote-svc-'));
    try {
      const store = createDataStoreSync({ storePath: path.join(tmpDir, 'store.json') });
      const base = {
        path: 'GUIDED' as const,
        clientName: 'Service Test',
        clientEmail: 'svc@test.ma',
        clientPhone: '+212661001122',
        clientRole: 'PROMOTEUR' as const,
        project: {
          projectNature: 'neuf',
          buildingType: 'residentiel',
          city: 'Oujda',
          surfaceM2: 120,
          floors: 1,
          buildings: 1,
          progressStage: 'plans_prets',
          supplyMode: 'SUPPLY_AND_LABOR' as const,
        },
        lots: [
          { lotId: 'habillage_exterieur_facade' as const, values: { surfaceFacade: 80, systemeFacade: 'alucobond_a2' } },
        ],
      };

      const bad = createQuoteFromSubmission(store, { ...base, quoteKind: 'amendment' });
      expect(bad.ok).toBe(false);
      if (!bad.ok) expect(bad.error).toBe('PARENT_QUOTE_REF_REQUIRED');

      const created = createQuoteFromSubmission(store, base);
      expect(created.ok).toBe(true);
      if (created.ok) {
        expect(created.receipt.reference).toMatch(/^MD-\d{4}-\d{4}$/);
        expect(created.record.subtotalHt).toBeGreaterThan(0);
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
