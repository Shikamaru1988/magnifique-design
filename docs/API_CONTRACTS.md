# API Contracts (`v1`)

All endpoints are served by Express (`server.ts`) under `/api/v1/*`, validated with Zod (`src/shared/schemas.ts`), and return JSON with `X-Correlation-ID`.

---

## Health & Readiness
- `GET /api/v1/health` → `200 { status: "ok", service, timestamp }`
- `GET /api/v1/ready` → `200 { status: "ready", storageDriver, timestamp }` or `503 { status: "not_ready" }`

## Public Catalogue & Leads
- `GET /api/v1/lots` | `GET /api/v1/lots/:slug`
- `GET /api/v1/realizations`
- `GET /api/v1/settings/public`
- `GET /api/v1/materials` | `GET /api/v1/materials/:slug`
- `GET /api/v1/partners`
- `POST /api/v1/contact`
- `POST /api/v1/newsletter` → `201 { id }`

## Quotes & Estimates
- `POST /api/v1/quotes/estimate` — server-side calculation (`EstimateRequestSchema`).
- `POST /api/v1/quotes/draft` | `GET /api/v1/quotes/draft/:token`
- `POST /api/v1/quotes` → `201 { receipt }` (requires `parentQuoteRef` if `quoteKind === "amendment"`).
- `GET /api/v1/quotes/public/:reference?token=<publicToken>` → `200 { receipt }` (includes frozen `approvedSnapshot` once accepted).

## Documents (Disk-Backed Upload & Async Jobs)
- `POST /api/v1/documents/upload` (`multipart/form-data`, field `files`) → `202 { batchId, jobId, accessToken, status, documents }`
- `GET /api/v1/documents/batch/:batchId/status?token=<accessToken>`
- `GET /api/v1/documents/:id/status?token=<accessToken>`

## Client Portal & Diagnostic Chantier
- `GET /api/v1/portal/public/:reference?token=<publicPortalToken>`
- `GET /api/v1/portal/photos/:photoKey` (token or verified owner/staff Bearer auth)
- `GET /api/v1/me/projects` | `GET /api/v1/me/projects/:id` (verified Bearer auth)

## Admin (`HttpOnly` Session Cookie or Staff Bearer Token)
- `POST /api/v1/admin/auth/passcode` → sets `md_admin_session` cookie
- `POST /api/v1/admin/auth/logout` | `GET /api/v1/admin/me`
- `GET /api/v1/admin/quotes`
- `PATCH /api/v1/admin/quotes/:id` — delegated to `server/services/quoteService.ts`; returns `409 QUOTE_IMMUTABLE` when mutating locked fields on an `ACCEPTED` quote (unless explicit `AdminQuoteAmendmentTransitionSchema`).
- `POST /api/v1/admin/quotes/:id/convert` → `201 { project }` (`DC-YYYY-NNNN`)
- `GET /api/v1/admin/contacts` | `GET /api/v1/admin/catalog` | `GET /api/v1/admin/audit-log`
- `PATCH /api/v1/admin/lots/:id` | `PATCH /api/v1/admin/ouvrages/:id` | `PATCH /api/v1/admin/settings`
- `GET / POST / DELETE /api/v1/admin/materials`, `/partners`, `/realizations`
- `GET /api/v1/admin/documents` | `POST /api/v1/admin/documents/:id/parse` | `GET /api/v1/admin/documents/:id/download` (RBAC: `OWNER`, `ADMIN`, `PM`)
- `GET /api/v1/admin/projects` | `PATCH /api/v1/admin/projects/:id` | `POST /api/v1/admin/projects/:id/milestones` | `POST /api/v1/admin/projects/:id/logs` (multipart `photos`) | `POST / PATCH /api/v1/admin/projects/:id/checkpoints` | `PUT /api/v1/admin/projects/:id/reception`
