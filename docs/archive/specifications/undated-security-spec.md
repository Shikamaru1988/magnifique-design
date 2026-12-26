# MAGNIFIQUE DESIGN — Security Specification & Dirty Dozen TDD

## 1. Data Invariants

1. **Public vs. Confidential Catalog Isolation**: Public catalog documents (`publicLots`, `realizations`, `publicSettings`) contain zero internal unit costs (`internalUnitPrice`), zero margin percentages, and zero client PII. Internal rates live exclusively in `ouvrages` (admin-only in Firestore) and the server-side `PricingEngine`.
2. **Identity & Role Integrity**: No user may self-assign `role` or `isAdmin` on `users/{uid}` or `admins/{uid}`. Admin elevation requires an existing verified admin (`reda.hamioui@gmail.com` bootstrap or an existing `admins/{uid}` document with `email_verified == true`).
3. **Immutable Audit Trail**: `auditLogs` supports `create` and `read` for verified admins only; `update` and `delete` are unconditionally denied (`if false`).
4. **PII Isolation**: Client contact details (`quotes`, `contacts`, `newsletter`, `users`) are never listable or readable by unauthenticated visitors or non-owner peers.
5. **Path & Payload Bounds**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), every string has explicit `.size()` bounds, arrays are strictly bounded (`<= 25` items), and timestamps on `create`/`update` match `request.time`.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)

1. **Unauthenticated read of internal unit rates**: `GET /ouvrages/ouv_1` without auth.
2. **Unauthenticated list of submitted quotes (PII leak)**: `LIST /quotes` without auth.
3. **Unauthenticated list of contact leads**: `LIST /contacts` without auth.
4. **Self-privilege escalation on user profile**: Signed-in non-admin creates `/users/{uid}` with `role: "OWNER"`.
5. **Role mutation on own profile update**: Signed-in non-admin updates `/users/{uid}` changing `role` from `"VIEWER"` to `"ADMIN"`.
6. **Shadow field injection on contact creation**: Payload includes `{ name, email, phone, message, status: "APPROVED", isVerified: true }`.
7. **Unverified email admin spoof**: Auth token has `email: "reda.hamioui@gmail.com"` with `email_verified: false`.
8. **ID poisoning (1.5KB document ID)**: `CREATE /contacts/<1500-char-id>` attempting path exhaustion.
9. **Audit log tampering**: Admin attempts `UPDATE /auditLogs/log_1` or `DELETE /auditLogs/log_1`.
10. **Cross-user quote read**: Signed-in user `uid_A` attempts `GET /quotes/quote_B` belonging to `uid_B`.
11. **Oversized quote lines array (Denial of Wallet)**: `CREATE /quotes` with `lines` array of 100 items (`> 25`).
12. **Client-forged timestamp**: `CREATE /quotes/q_1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
13. **Cross-client Diagnostic Chantier project read**: Signed-in user `uid_A` attempts `GET /diagnosticProjects/proj_B` owned by `uid_B`.
14. **Client self-mutation on Diagnostic Chantier**: Non-admin project owner attempts `UPDATE /diagnosticProjects/proj_A` changing `status` to `"WARRANTY"` or `progressPercent` to `100`.
15. **Uploaded document cross-user access**: Non-admin user `uid_A` attempts `GET /uploadedDocuments/doc_B` owned by `uid_B`.

