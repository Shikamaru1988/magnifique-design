import crypto from 'node:crypto';
import {
  AdminQuoteAmendmentTransitionSchema,
  type AdminUpdateQuoteSchema,
  type SubmitQuoteRequestSchema,
} from '../../../packages/shared/schemas.ts';
import type {
  AdminQuoteRecord,
  ApprovedQuoteSnapshot,
  PublicSettings,
  SubmittedQuoteReceipt,
} from '../../../packages/shared/types.ts';
import {
  computeFullQuote,
  computeValidUntilIso,
  DEFAULT_QUOTE_VALIDITY_DAYS,
  TVA_RATE,
} from './pricingEngine.ts';
import type { ServerDataStore } from '../stores/store.ts';
import type { z } from 'zod';

export type AdminUpdateQuoteInput = z.infer<typeof AdminUpdateQuoteSchema>;
export type SubmitQuoteInput = z.infer<typeof SubmitQuoteRequestSchema>;

export type CreateQuoteResult =
  | { ok: true; record: AdminQuoteRecord; receipt: SubmittedQuoteReceipt }
  | { ok: false; status: 400; error: 'PARENT_QUOTE_REF_REQUIRED' };

export function toSubmittedQuoteReceipt(record: AdminQuoteRecord): SubmittedQuoteReceipt {
  return {
    id: record.id,
    reference: record.reference,
    publicToken: record.publicToken,
    path: record.path,
    tier: record.tier,
    status: record.status,
    quoteKind: record.quoteKind,
    parentQuoteRef: record.parentQuoteRef,
    validityDays: record.validityDays,
    validUntil: record.validUntil,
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
}

export function createQuoteFromSubmission(
  store: ServerDataStore,
  input: SubmitQuoteInput
): CreateQuoteResult {
  const quoteKind = input.quoteKind ?? 'initial';
  const parentQuoteRef =
    quoteKind === 'amendment' && input.parentQuoteRef?.trim()
      ? input.parentQuoteRef.trim()
      : undefined;

  if (quoteKind === 'amendment' && !parentQuoteRef) {
    return { ok: false, status: 400, error: 'PARENT_QUOTE_REF_REQUIRED' };
  }

  const computed = computeFullQuote({
    project: input.project,
    selectedLots: input.lots,
    lotsCatalog: store.getPublicLots(),
    ouvragesCatalog: store.getOuvrages(),
    path: input.path,
  });

  const reference = store.nextQuoteReference();
  const publicToken = crypto.randomBytes(16).toString('hex');
  const now = new Date().toISOString();
  const validityDays = input.validityDays ?? DEFAULT_QUOTE_VALIDITY_DAYS;
  const validUntil = computeValidUntilIso(now, validityDays);

  const record: AdminQuoteRecord = {
    id: `qt_${crypto.randomUUID().slice(0, 12)}`,
    reference,
    publicToken,
    path: input.path,
    tier: computed.publicResult.tier,
    status: 'NEW',
    quoteKind,
    ...(parentQuoteRef ? { parentQuoteRef } : {}),
    validityDays,
    validUntil,
    clientName: input.clientName,
    clientEmail: input.clientEmail,
    clientPhone: input.clientPhone,
    clientCompany: input.clientCompany,
    clientRole: input.clientRole,
    project: input.project,
    estimate: {
      ...computed.publicResult,
      validityDays,
    },
    subtotalHt: computed.subtotalHt,
    tva: computed.tva,
    totalTtc: computed.totalTtc,
    internalNotes: '',
    commercialAdjustmentPercent: 0,
    internalLines: computed.internalLines.map((line) => ({
      lineId: line.lineId,
      lotId: line.lotId,
      designationFr: line.designationFr,
      quantity: line.quantity,
      unit: line.unit,
      unitPriceHt: line.unitPriceHt,
      lineHt: line.lineHt,
      supplyMode: line.supplyMode,
    })),
    createdAt: now,
    updatedAt: now,
  };

  store.saveQuote(record);
  return { ok: true, record, receipt: toSubmittedQuoteReceipt(record) };
}

export type ApplyQuoteUpdateResult =
  | { ok: true; updated: AdminQuoteRecord; commercialAdjustmentPercent: number }
  | { ok: false; status: 409; error: 'QUOTE_IMMUTABLE'; message: string };

export function buildApprovedQuoteSnapshot(
  quote: AdminQuoteRecord,
  settings?: PublicSettings,
  approvedAt: string = new Date().toISOString()
): ApprovedQuoteSnapshot {
  const tvaRatePercent = settings?.tvaRatePercent ?? 20;
  const legalMentions: ApprovedQuoteSnapshot['legalMentions'] = {
    brandTitle: settings?.brandName?.trim() || 'MAGNIFIQUE DESIGN',
    ...(settings?.founderName?.trim() ? { founderName: settings.founderName.trim() } : {}),
    ...(settings?.ice?.trim() ? { ice: settings.ice.trim() } : {}),
    ...(settings?.rc?.trim() ? { rc: settings.rc.trim() } : {}),
    ...(settings?.taxId?.trim() ? { taxId: settings.taxId.trim() } : {}),
    ...(settings?.patente?.trim() ? { patente: settings.patente.trim() } : {}),
    ...(settings?.decennale?.trim() ? { decennale: settings.decennale.trim() } : {}),
    ...(settings?.pdfFooterFr?.trim() ? { pdfFooterFr: settings.pdfFooterFr.trim() } : {}),
  };

  const canonical = JSON.stringify({
    reference: quote.reference,
    approvedAt,
    subtotalHt: quote.subtotalHt,
    tva: quote.tva,
    totalTtc: quote.totalTtc,
    tvaRatePercent,
    legalMentions,
    internalLines: quote.internalLines,
  });
  const integrityHash = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');

  return {
    approvedAt,
    subtotalHt: quote.subtotalHt,
    tva: quote.tva,
    totalTtc: quote.totalTtc,
    tvaRatePercent,
    legalMentions,
    integrityHash,
  };
}

export function applyAdminQuoteUpdate(
  existing: AdminQuoteRecord,
  input: AdminUpdateQuoteInput,
  rawBody: unknown,
  settings?: PublicSettings
): ApplyQuoteUpdateResult {
  if (existing.status === 'ACCEPTED') {
    const isExplicitAmendmentTransition = AdminQuoteAmendmentTransitionSchema.safeParse(rawBody).success;
    const mutatesStatus = input.status !== undefined && input.status !== existing.status;
    const mutatesAdjustment =
      input.commercialAdjustmentPercent !== undefined &&
      input.commercialAdjustmentPercent !== existing.commercialAdjustmentPercent;
    const mutatesValidity =
      input.validityDays !== undefined &&
      input.validityDays !== (existing.validityDays ?? DEFAULT_QUOTE_VALIDITY_DAYS);
    const mutatesKindOrParent =
      (input.quoteKind !== undefined && input.quoteKind !== (existing.quoteKind ?? 'initial')) ||
      (input.parentQuoteRef !== undefined &&
        input.parentQuoteRef.trim() !== (existing.parentQuoteRef ?? '').trim());

    if (
      mutatesStatus ||
      mutatesAdjustment ||
      mutatesValidity ||
      (mutatesKindOrParent && !isExplicitAmendmentTransition)
    ) {
      return {
        ok: false,
        status: 409,
        error: 'QUOTE_IMMUTABLE',
        message:
          'Accepted quote is locked. Use an explicit amendment transition (quoteKind: "amendment", parentQuoteRef) or create a new amendment quote.',
      };
    }
  }

  const adj = input.commercialAdjustmentPercent ?? existing.commercialAdjustmentPercent;
  const multiplier = 1 + adj / 100;
  const baseSubtotal = existing.internalLines.reduce((acc, l) => acc + l.lineHt, 0);
  const subtotalHt = Math.round(baseSubtotal * multiplier * 100) / 100;
  const tva = Math.round(subtotalHt * TVA_RATE * 100) / 100;
  const totalTtc = Math.round((subtotalHt + tva) * 100) / 100;

  const nextQuoteKind = input.quoteKind ?? existing.quoteKind ?? 'initial';
  const nextParentRef =
    nextQuoteKind === 'amendment'
      ? (input.parentQuoteRef ?? existing.parentQuoteRef)?.trim() || undefined
      : undefined;
  const nextValidityDays = input.validityDays ?? existing.validityDays ?? DEFAULT_QUOTE_VALIDITY_DAYS;
  const nextValidUntil = computeValidUntilIso(existing.createdAt, nextValidityDays);
  const nextStatus = input.status ?? existing.status;
  const now = new Date().toISOString();

  const updated: AdminQuoteRecord = {
    ...existing,
    status: nextStatus,
    internalNotes: input.internalNotes ?? existing.internalNotes,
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
    updatedAt: now,
  };

  if (nextStatus === 'ACCEPTED' && !existing.approvedSnapshot) {
    updated.approvedSnapshot = buildApprovedQuoteSnapshot(updated, settings, now);
  } else if (existing.approvedSnapshot) {
    updated.approvedSnapshot = existing.approvedSnapshot;
  }

  return { ok: true, updated, commercialAdjustmentPercent: adj };
}
