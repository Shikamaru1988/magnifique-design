# Architecture — MAGNIFIQUE DESIGN

## High-Level Topology
Single-repository full-stack TypeScript application served on port `3000`:
- **Dev**: `tsx server.ts` mounts Vite middleware for SPA serving.
- **Prod**: `NODE_ENV=production vite build` outputs static client assets into `dist/`; `server.ts` serves `dist/` with server-side SEO meta injection (`server/seo.ts`) and Express REST routes under `/api/v1/*`.

## Module Boundaries
| Layer | Path | Responsibility | Client Bundle? |
|---|---|---|---|
| Web UI | `src/pages/`, `src/components/`, `src/lib/` | React 19 views, client router, PDF export helper, Firebase client wrapper (`PortalPage`/`AdminPage` only) | Yes (code-split per route) |
| Shared Contracts | `src/shared/` | i18n dictionaries (`fr.ts`/`ar.ts`), seed catalogs (`lotsSeed.ts`, `materialsSeed.ts`, `catalogData.ts`), Zod schemas (`schemas.ts`) | Only UI-imported modules (`schemas.ts` is server-only) |
| Backend API | `server.ts`, `server/routes/`, `server/services/`, `server/middleware/`, `server/stores/` | Express 4 routes, RBAC & session auth, DXF analyzer, Gemini document parser, atomic JSON / optional DynamoDB store | **Never** |
| Static Media | `public/images/`, `public/brand/` | `40` optimized `.webp` images (`1.9M`) and brand marks (`55K`) | Served statically |
| Tests | `tests/` | Vitest unit/integration suite (`12` files / `49` tests) | No |

## Chunk Isolation (Measured Baseline `v0.1.0`)
- Preloaded on `/`: `402,445 B` raw / **`125,693 B` gzip (`122.75 KiB`, budget `≤ 400 KB` gzip)** across `5` chunks (`index-CYThe0mX.js`, `vendor-react`, `ui-icons`, `vite-preload`, `rolldown-runtime`).
- Lazy route chunks: `12` page modules + `materialsSeed` (`9,302 B` raw / `3,449 B` gzip).
- Heavy PDF stack (`vendor-jspdf`, `vendor-qrcode`, `vendor-html2canvas`, `vendor-canvg`): dynamic import on export action via `src/lib/pdfExport.ts`.
- Firebase Auth / Firestore (`firebase-auth`, `firebase-firestore`, `authMessages`): reachable strictly from `/portal` and `/admin`.
- Server-only packages (`zod`, `dxf-parser`, `firebase-admin`): `0` occurrences in `dist/assets/*.js`.

## Frozen Boundaries
- `/admin` functional logic and `/portal` auth rules remain frozen pending dedicated security/product sprints.
- See `docs/adr/0001-keep-single-repo-layout.md` and `docs/adr/0002-code-splitting-and-server-only-deps.md`.
