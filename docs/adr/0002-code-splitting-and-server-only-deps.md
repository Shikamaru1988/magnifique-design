# ADR 0002 — Code-Splitting Strategy & Server-Only Dependencies

- **Status**: Accepted
- **Date**: 2026-12-23
- **Deciders**: Staff Product Engineer

## Context
Initial audit reported `1 959 KB` JS (subsequently reconciled as total raw JS across all `27` chunks: `2,011,181 B`, NOT initial `/` JS). The target budget for route `/` is `≤ 400 KB` gzip.

## Decision
1. Lazy-load all non-home route components and `src/shared/materialsSeed.ts` (`MATERIALS_SEED`, `PARTNERS_SEED`) via dynamic `import()`.
2. Keep `vendor-react`, `ui-icons`, `vite-preload`, and `rolldown-runtime` in explicit Rolldown `codeSplitting.groups` (`vite.config.ts`).
3. Keep `jspdf`, `qrcode`, `html2canvas`, and `canvg` behind dynamic imports inside `src/lib/pdfExport.ts`.
4. Keep `firebase/auth` and `firebase/firestore` imported exclusively from `/portal` and `/admin` modules.
5. Keep `zod`, `dxf-parser`, and `firebase-admin` strictly server-side (`0` client hits).

## Consequences
- Preloaded `/` JS: `402,445 B` raw / `125,693 B` gzip (`122.75 KiB`, well below `400 KB` gzip).
- Both i18n dictionaries (`fr.ts`, `ar.ts`) and `lotsSeed.ts` remain synchronous in `index-*.js` to prevent FR↔AR flicker and guarantee immediate 11-lot catalog rendering on `/`.
