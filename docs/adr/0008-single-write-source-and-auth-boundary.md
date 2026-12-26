# ADR 0008 — Single Write Authority & Fail-Closed Auth Boundary

- **Status**: Accepted
- **Date**: 2026-12-26
- **Deciders**: Staff Release & Architecture Review

## Context
Previously, four admin tabs (`AdminQuotesTab`, `AdminCatalogTab`, `AdminSettingsTab`, `AdminRealizationsTab`) performed secondary browser-side `setDoc()` writes to Firestore after Express API mutations succeeded, creating a split-brain risk and pulling ~425 kB of `firebase/firestore` into the client bundle.

## Decision
- **Single write authority:** Express (`/api/v1/admin/*`) + the configured server `DataStore` (`JsonDataStore` active; `AwsDynamoStore` marked `INACTIVE — Phase 3 future adapter`) are the sole source of truth for all mutations. Browser-side `sync*ToFirestore` helpers and `firebase/firestore` imports are removed from `apps/web/src/lib/firebase.ts`.
- **Auth boundary:** Firebase Auth remains client-side for identity; `firebase-admin` initializes lazily in `apps/api/middleware/auth.ts` only when verifying a `Bearer` token. Admin passcode sessions use HMAC-SHA256 `HttpOnly; SameSite=Lax` cookies with same-origin mutation checks.
- **Fail-closed production config:** Both `apps/api/index.ts` and `api/index.ts` enforce `validateProductionAuthConfig()` in `NODE_ENV === 'production'` (`ADMIN_SESSION_SECRET` ≥ 32 chars, non-default `ADMIN_PASSCODE` ≥ 12 chars).

## Consequences
- Zero client/server data divergence and a ~425 kB smaller frontend production bundle.
- Production startup fails closed if auth secrets are missing or weak.

## Alternatives Rejected
- **Dual-write from browser to Firestore:** Rejected due to silent divergence on rule rejections/network failures and unnecessary bundle bloat.
