# ADR 0007 — Vercel Ephemeral `/tmp` Storage & Serverless Boundary

- **Status**: Accepted
- **Date**: 2026-12-26
- **Deciders**: Staff Release & Architecture Review

## Context
The repository includes a Vercel adapter (`api/index.ts`, `vercel.json`) for preview/demo deployments alongside the primary EC2 + EBS (`JsonDataStore` + local/S3 storage) and future Phase 3 (`AwsDynamoStore` + S3) targets.

## Decision
- **Explicit demo/preview boundary:** When `process.env.VERCEL` is set, `api/index.ts` and `JsonDataStore` store runtime JSON state and uploaded files under `os.tmpdir()/magnifique-design-data`, which is **ephemeral across cold starts and not shared across serverless instances**.
- **Inline document processing on Vercel:** Because Vercel Serverless freezes/terminates background `setImmediate` work after an HTTP response is sent, `POST /api/v1/documents/upload` and `POST /api/v1/admin/documents/:id/parse` execute `runDocumentBatchJob()` inline when `process.env.VERCEL` is set and return `200` with the final job state instead of `202` + `setImmediate`.
- **Fail-closed guards:** `api/index.ts` calls `validateProductionAuthConfig()` when `NODE_ENV === 'production'` and rejects `STORAGE_DRIVER=dynamodb` with `ASYNC_INIT_REQUIRED` (since `createApp()` uses `createDataStoreSync()`).

## Consequences
- Preview/demo deployments on Vercel work zero-config without external databases, while clearly documenting that durable production requires EC2 + EBS (Phase 1) or DynamoDB + S3 (Phase 3).
- Background document jobs on EC2 (`apps/api/index.ts`) continue to return `202` immediately and process asynchronously via `runDocumentBatchJobAsync()`.

## Alternatives Rejected
- **Silently returning `202` + `setImmediate` on Vercel:** Rejected because serverless function freeze kills background Gemini/document jobs mid-flight.
- **Silent fallback to `EPHEMERAL_SESSION_SECRET` on Vercel production:** Rejected because it breaks cookie sessions across invocations and weakens passcode security.
