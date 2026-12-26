import crypto from 'node:crypto';
import type {
  AdminQuoteRecord,
  AuditLogRecord,
  DiagnosticProject,
} from '../../../packages/shared/types.ts';
import { computeValidUntilIso, DEFAULT_QUOTE_VALIDITY_DAYS } from '../services/pricingEngine.ts';
import { computeProjectProgress } from '../services/projectBuilder.ts';
import { createInitialStoreState, type StoreState } from './storeTypes.ts';

export const AUDIT_LOG_CACHE_LIMIT = 500;

export function safeTokenMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export function formatQuoteReference(seq: number, year = new Date().getFullYear()): string {
  return `MD-${year}-${String(seq).padStart(4, '0')}`;
}

/**
 * Normalizes B2B quote invariants across both JSON and DynamoDB stores:
 * - quoteKind defaults to 'initial'
 * - 'amendment' requires a non-empty parentQuoteRef
 * - 'initial' strips any stale parentQuoteRef
 * - validityDays defaults to DEFAULT_QUOTE_VALIDITY_DAYS and stays synced with validUntil & estimate.validityDays
 */
export function normalizeQuoteRecord(input: AdminQuoteRecord): AdminQuoteRecord {
  const quote = structuredClone(input);
  const quoteKind = quote.quoteKind ?? 'initial';
  const trimmedParent = quote.parentQuoteRef?.trim() || undefined;

  if (quoteKind === 'amendment' && !trimmedParent) {
    throw new Error('PARENT_QUOTE_REF_REQUIRED');
  }

  const rawValidity = quote.validityDays ?? DEFAULT_QUOTE_VALIDITY_DAYS;
  const validityDays =
    Number.isInteger(rawValidity) && rawValidity >= 1 && rawValidity <= 365
      ? rawValidity
      : DEFAULT_QUOTE_VALIDITY_DAYS;

  const createdAt = quote.createdAt || new Date().toISOString();
  const validUntil =
    quote.validUntil && quote.validUntil.trim().length > 0
      ? quote.validUntil
      : computeValidUntilIso(createdAt, validityDays);

  const normalized: AdminQuoteRecord = {
    ...quote,
    createdAt,
    quoteKind,
    validityDays,
    validUntil,
    estimate: {
      ...quote.estimate,
      validityDays,
    },
  };

  if (quoteKind === 'amendment' && trimmedParent) {
    normalized.parentQuoteRef = trimmedParent;
  } else {
    delete normalized.parentQuoteRef;
  }

  return normalized;
}

/**
 * Normalizes a DiagnosticProject on save while strictly preserving
 * siteReserves, trackingSteps, selectedMaterialSlugs, materialVisas, and reception.
 */
export function normalizeProjectRecord(updated: DiagnosticProject): DiagnosticProject {
  const cloned = structuredClone(updated);
  return {
    ...cloned,
    progressPercent: computeProjectProgress(cloned.milestones),
    ...(cloned.siteReserves !== undefined
      ? { siteReserves: structuredClone(cloned.siteReserves) }
      : {}),
    updatedAt: new Date().toISOString(),
  };
}

export function buildAuditLogRecord(
  entry: Omit<AuditLogRecord, 'id' | 'createdAt'>
): AuditLogRecord {
  return {
    ...entry,
    id: `aud_${crypto.randomUUID().slice(0, 12)}`,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Merges a persisted partial state with current seed data (brand name normalization,
 * newly added lots/ouvrages, non-empty catalog fallbacks).
 */
export function hydrateStateWithSeeds(parsed: Partial<StoreState>): StoreState {
  const initial = createInitialStoreState();
  const mergedSettings = parsed.settings
    ? { ...initial.settings, ...parsed.settings }
    : initial.settings;

  if (mergedSettings.brandName === 'MAGNIFIQUE DESIGNE') {
    mergedSettings.brandName = 'MAGNIFIQUE DESIGN';
  }

  const existingLots = parsed.lots?.length ? [...parsed.lots] : [...initial.lots];
  const lotIds = new Set(existingLots.map((l) => l.id));
  for (const seedLot of initial.lots) {
    if (!lotIds.has(seedLot.id)) {
      existingLots.push(seedLot);
    }
  }

  const existingOuvrages = parsed.ouvrages?.length ? [...parsed.ouvrages] : [...initial.ouvrages];
  const ouvrageIds = new Set(existingOuvrages.map((o) => o.id));
  for (const seedOuv of initial.ouvrages) {
    if (!ouvrageIds.has(seedOuv.id)) {
      existingOuvrages.push(seedOuv);
    }
  }

  return {
    ...initial,
    ...parsed,
    lots: existingLots,
    ouvrages: existingOuvrages,
    realizations: parsed.realizations?.length ? parsed.realizations : initial.realizations,
    materials: parsed.materials?.length ? parsed.materials : initial.materials,
    partners: parsed.partners?.length ? parsed.partners : initial.partners,
    settings: mergedSettings,
    quotes: (parsed.quotes ?? []).map((q) => {
      try {
        return normalizeQuoteRecord(q);
      } catch {
        return structuredClone(q);
      }
    }),
    auditLogs: (parsed.auditLogs ?? []).slice(0, AUDIT_LOG_CACHE_LIMIT),
    projects: (parsed.projects ?? []).map((p) => structuredClone(p)),
  };
}
