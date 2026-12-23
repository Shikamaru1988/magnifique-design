# ADR 0001 — Keep Single-Repository Root Layout (`src/`, `server/`, `src/shared/`)

- **Status**: Accepted
- **Date**: 2026-12-23
- **Deciders**: Staff Product Engineer / Technical Creative Director

## Context
Splitting the repository into a monorepo (`apps/web` + `apps/api`) was considered during the `v0.1.0` freeze.

## Decision
Keep the single-repository root layout (`src/`, `server/`, `src/shared/`, `server.ts`, `vite.config.ts`, `tsconfig.json`, `package.json`). Enforce logical separation through directory boundaries, import discipline, and CI checks rather than moving files across workspace packages.

## Rationale
- Preserves runtime compatibility with the AI Studio container and existing deployment scripts (`tsx server.ts`, `vite build`).
- Guarantees zero churn or regression against the verified Gap 1–4 chunk graph (`dist/.vite/manifest.json`, `122.75 KiB` gzip preloaded on `/`) and 15 active routes.
- Keeps dependency management simple (single lockfile, no workspace symlink complexity).

## Consequences
- `src/shared/schemas.ts` stays physically under `src/shared/` despite being server-only; CI verifies `dxf-parser` and `firebase-admin` never leak into `dist/assets/*.js`.
- Revisit monorepo extraction only if `apps/web` and `apps/api` acquire independent release cadences or separate teams.
