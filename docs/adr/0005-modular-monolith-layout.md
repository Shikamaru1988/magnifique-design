# ADR 0005 — Modular Monolith Layout (`apps/web`, `apps/api`, `packages/shared`)

- **Status**: Accepted (supersedes ADR 0002's root-level `src/` + `server/` layout)
- **Date**: 2026-12-26
- **Deciders**: Staff Release & Architecture Review

## Context
As the codebase grew to include Express `v1` routes, domain services (`quoteService`, `documentJobService`, `pricingEngine`), a Vercel serverless adapter (`api/index.ts`), and a React/Vite frontend, keeping `server/`, `src/`, and `src/shared/` flat at the root blurred ownership and build boundaries.

## Decision
Reorganize the repository into a single-lockfile modular monolith with three explicit boundaries:
- `apps/web/`: React + Vite SPA (`index.html`, `public/`, `src/`).
- `apps/api/`: Express API (`app.ts`, `config.ts`, `middleware/`, `routes/`, `services/`, `stores/`).
- `packages/shared/`: Zod schemas (`schemas.ts`), domain types (`types.ts`), i18n dictionaries, and catalog seeds shared by both apps.
- `api/index.ts`: Thin Vercel serverless entrypoint wrapping `createApp()`.

## Consequences
- Single `package.json`, `tsconfig.json`, and `npm ci && npm run lint && npm test && npm run build` CI gate with zero workspace symlink overhead.
- Clear import boundaries (`apps/web` never imports `apps/api` or `firebase-admin`; `packages/shared` has no runtime server dependencies).
- Extraction to separate deployable services later only requires splitting `apps/api` and `apps/web` along existing module boundaries.

## Alternatives Rejected
- **Multi-service microservices:** Rejected due to single-team velocity, shared Zod validation contracts, and unnecessary distributed failure modes.
- **Polyrepo split:** Rejected because schema/type changes would require cross-repo versioning for a single product.
