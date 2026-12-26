# MAGNIFIQUE DESIGN

Full-stack web application for **MAGNIFIQUE DESIGN** (construction, architectural finishes, material catalog, configurator, client portal, and Diagnostic Chantier admin operations).

## Architecture (Modular Monolith)

```
apps/web (React 19 + Vite 8 -> dist/)
   │
   ├── HTTP /api/v1/* (Single Write Authority)
   ▼
apps/api (Express 4 + tsx on Node >=24.12.0)  <── api/index.ts (Vercel Serverless adapter)
   │
   ├── Zod Contracts & Seeds ──▶ packages/shared (schemas, types, i18n, lots/materials seeds)
   └── Persistence           ──▶ JsonDataStore (.data/ or Vercel /tmp) | AwsDynamoStore (INACTIVE Phase 3)
```

- **Single Write Authority:** Express (`/api/v1/admin/*`) + server `DataStore` are the sole write authority. Firebase Auth is used only for client identity; `firebase-admin` initializes lazily on Bearer verification.
- **Storage Boundary:** Local JSON (`fs.fsyncSync` + atomic `renameSync`) is reliable for single-process EC2 + EBS. Vercel `/tmp` (`process.env.VERCEL=1`) is **ephemeral demo/preview-only**; `POST /api/v1/documents/upload` executes inline on Vercel instead of `setImmediate`.

## Quick Local Start & CI Gate

```bash
npm ci && npm run dev
```

CI / Pre-merge Gate:
```bash
npm run lint && npm test && npm run build
```

## Environment Matrix

| Variable | Default / Dev | Production / Notes |
|---|---|---|
| `NODE_ENV` | `development` | `production` enforces `validateProductionAuthConfig()` in both `apps/api/index.ts` and `api/index.ts` |
| `ADMIN_SESSION_SECRET` | Ephemeral CSPRNG | **Required ≥ 32 chars** in production (fail-closed) |
| `ADMIN_PASSCODE` | `admin123456` (dev only) | **Required ≥ 12 chars** and non-default in production (fail-closed) |
| `ADMIN_BOOTSTRAP_EMAILS` | Fallback owner email | Comma-separated owner allowlist for Firebase Bearer RBAC |
| `STORAGE_DRIVER` | `json` | `json` (active) or `dynamodb` (requires async `createDataStore()`; rejected by `api/index.ts`) |
| `DOCUMENT_STORAGE_DRIVER` | `local` | `local` (`.data/uploads` or `/tmp` on Vercel) or `s3` |
| `GEMINI_API_KEY` | unset (`manual-fallback`) | Optional; degrades deterministically to `manual-fallback` when absent |
| `MAX_UPLOAD_FILE_BYTES` | `26214400` (25 MB) | Bounded `[1 MB, 50 MB]`; batch max `100 MB` |
| `VERCEL` | unset | Switches runtime data/uploads to `os.tmpdir()` (ephemeral) and runs doc jobs inline |

## Documentation

- **[Documentation Index](docs/README.md)** — Architecture, ADRs (`0001`–`0008`), API contracts, and testing guides.
- **[Deployment Runbook](docs/deployment.md)** — Phase 1 EC2 target, release scripts, and backup/restore.
- **[Manual E2E Test Guide](docs/e2e-test-guide.md)** — Browser preview and QA walkthrough.
- **[Changelog](CHANGELOG.md)** — Version history and local freeze traceability.
