# ADR 0006 — Server-Side Pricing & Immutable Approved Quotes

- **Status**: Accepted
- **Date**: 2026-12-26
- **Deciders**: Staff Release & Architecture Review

## Context
Public configurator estimates and formal B2B/B2C quotes (`MD-YYYY-NNNN`) must prevent client-side price tampering, protect internal unit margins, and guarantee that an `ACCEPTED` quote cannot silently change if catalog prices or tax/legal settings are updated later.

## Decision
- **Server-only pricing:** `computePublicEstimate()` and `quoteService.ts` calculate all totals (`subtotalHt`, `tva` via `TVA_RATE`, `totalTtc`) on the server; public endpoints (`/api/v1/lots`, `/api/v1/quotes/public/:ref`) never expose `internalUnitPrice` or `marginPercent`.
- **Sequential references:** Quotes receive monotonic `MD-YYYY-NNNN` references assigned by the store.
- **Immutability lock:** Once a quote transitions to `ACCEPTED`, `applyAdminQuoteUpdate()` in `apps/api/services/quoteService.ts` freezes a SHA-256 `approvedSnapshot` (including `tvaRatePercent`, `totalTtc`, `legalMentions.decennale`, and `integrityHash`) and rejects financial/status/validity mutations with `409 QUOTE_IMMUTABLE`.
- **Amendments:** Post-acceptance changes require an explicit `quoteKind: 'amendment'` with `parentQuoteRef`.

## Consequences
- Catalog `ouvrages` and `settings` edits never retroactively alter accepted quote receipts or PDF/QR exports.
- Client-submitted prices or `internalLines` payloads are ignored or rejected by strict Zod schemas.

## Alternatives Rejected
- **Client-side total calculation:** Rejected due to price-tampering risk and internal margin exposure.
- **Soft-warning on accepted quote edits:** Rejected because legal/accounting integrity requires hard `409` enforcement.
