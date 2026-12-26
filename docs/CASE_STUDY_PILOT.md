# Pilot Case Study — MAGNIFIQUE DESIGN (Phase 1 Monolith)

## Context
Transitioning a React 19 / Express 4 BTP finishing application from an AI-assisted POC into a production-ready, demonstrable Phase 1 MVP without a premature stack rewrite.

## Key Engineering Decisions
1. **Modular Monolith on Existing Stack:** Preserved React 19 + TypeScript strict + Vite 8 + Express 4 + Zod (`src/shared/schemas.ts`) with extracted services (`quoteService.ts`, `documentJobService.ts`).
2. **Immutable Approved Quotes:** Added `409 QUOTE_IMMUTABLE` lock and SHA-256 `approvedSnapshot` (HT/TVA/TTC, TVA rate, legal mentions) consumed directly by `src/lib/pdfExport.ts`.
3. **Hardened Disk-Backed Uploads:** Replaced `multer.memoryStorage()` with `TEMP_UPLOAD_DIR` `diskStorage` and guaranteed `finally` cleanup, keeping magic bytes, OOXML checks, SHA-256 dedup, and `realpathSync` confinement.
4. **Optional AI & Auth Independence:** Isolated `@google/genai` behind `AiDocumentProvider` with deterministic `manual-fallback` (zero crash/503 without `GEMINI_API_KEY`) and lazy-initialized `firebase-admin` on demand.
5. **Reproducible Local-First Operations:** Single-process atomic JSON store (`fs.fsyncSync` + `renameSync`), `scripts/local-production.sh`, `scripts/preflight-storage.sh`, and `scripts/build-release.sh`.

## Verification Baseline
- `npm run lint` (`tsc --noEmit`): **PASS**
- `npm run build` (`vite build`): **PASS**
- `npm test` (`vitest run`): **18/18 test files, 68/68 tests PASS**
- Local acceptance (`scripts/local-production.sh`): Auth, newsletter & PDF persistence across restart, missing `.data` → `503`.
