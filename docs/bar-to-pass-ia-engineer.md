# Bar to Pass Senior AI Engineer Review — MAGNIFIQUE DESIGN

**Branch:** `feature/antigravity-release-engineering`  
**Current Baseline:**
- `apps/api/services/documentIntelligence.ts` (`AiDocumentProvider`, `gemini-4-hydrogen` + `gemini-3.1-flash-lite` fallback, `manual-fallback` when `GEMINI_API_KEY` is missing, prompt/response SHA-256 hashes, `usageTokens`, `latencyMs`)
- `apps/api/services/documentJobService.ts` (`runDocumentBatchJobAsync`, `classifyDocumentParseError`)
- `apps/api/routes/documentRoutes.ts` (disk-backed `multer`, `finally` cleanup, magic bytes, OOXML validation, SHA-256 dedup, `realpathSync` confinement)
- `api/index.ts` & `vercel.json` (Vercel `/tmp` ephemeral adapter)
- **20/20 test files (75/75 passing Vitest tests)**

**Core Question:** *What is missing for a senior AI engineer reviewer to treat this as real AI engineering, not just a Gemini API wrapper?*

---

## 1. Executive Scorecard (AI Engineer Bar vs. Current State)

| Dimension | Current State | AI Engineer Bar | Gap |
|---|---|---|---|
| **Grounding & Citations** | Maps `lineItems` to valid `LotSlug` + `sourceDocName` + free-text `confidenceReasonFr/Ar` | Strict page/sheet/span citations linking every extracted quantity to its exact source location, separating verified facts from inference | **P0** |
| **Schema / Contract Enforcement** | Passes `responseSchema` to Gemini, then runs `JSON.parse(rawText) as RawGeminiExtraction` (no runtime Zod check!) | Runtime Zod validation on raw LLM output + bounded retries/repair on malformed JSON before persisting | **P0** |
| **Failure / 503 / Fallback Handling** | 3-attempt exponential backoff + jitter, `gemini-3.1-flash-lite` fallback, `manual-fallback` on missing key, `classifyDocumentParseError` | Explicit per-call timeout (`AbortSignal`), malformed-JSON handling, idempotent job state guards, and verified `FAILED` transitions | **P0** |
| **Evals & Regression Harness** | Stubbed unit/integration tests only (`documentPipeline.test.ts`, `documentProvider.test.ts`) | Offline golden fixture suite (Moroccan BTP/CPS/DQE PDFs, DXF, XLSX/DOCX, noisy scans) measuring field precision, schema pass rate, and fallback rate | **P1** |
| **Observability & Cost / Token Controls** | Logs `promptHash`, `responseHash`, `latencyMs`, `usageTokens`, `model` as JSON stdout | Enforced token/byte budgets per batch, truncation/chunking policy, p50/p95 tracking, and serverless timeout ceiling awareness (Vercel) | **P1** |
| **Security, PII & Data Sovereignty** | Magic bytes, OOXML checks, SHA-256 dedup, `realpathSync` confinement, RBAC (`OWNER`/`ADMIN`/`PM`) | Documented data-egress boundary (what is sent to Gemini vs. parsed locally), prompt-injection guardrails for untrusted documents, and upload retention/TTL | **P1** |
| **Latency & Async Job Architecture** | `setImmediate()` in-process background job (`documentJobService.ts`) | Clear production honesty: `setImmediate()` is unreliable on Vercel Serverless after response returns; durable queue/worker required beyond Phase 1 EC2 | **P1** |

---

## 2. Exact Gaps Blocking AI Engineer Approval (P0 / P1 / P2)

### P0 — Deterministic Schema Validation & Citation Grounding
- **Problem:** `apps/api/services/documentIntelligence.ts` trusts `JSON.parse(rawText) as RawGeminiExtraction` without runtime Zod validation, and `sourceDocName` does not pinpoint page/line/sheet origin.
- **Files to Inspect / Add:**
  - `apps/api/services/documentIntelligence.ts`
  - `packages/shared/schemas.ts` (add `RawLlmExtractionSchema` + citation metadata fields: `sourcePage?`, `sourceSheet?`, `sourceSpan?`, `groundingStatus: 'EXTRACTED' | 'INFERRED' | 'MANUAL'`)
  - `tests/documentIntelligenceSchema.test.ts` *(new)*
- **Tasks:**
  1. Parse every LLM output through `RawLlmExtractionSchema.safeParse()` — never cast with `as`.
  2. Flag any item lacking a verifiable numeric source as `groundingStatus: 'INFERRED'` (`TO_VALIDATE`), never `VERIFIED`.
  3. Extend `dxfSummaries` linkage so deterministic DXF quantities are explicitly tagged as non-LLM ground truth.
- **Acceptance Criteria:** Malformed or out-of-range LLM JSON never reaches `store.updateBatchStatus(..., 'DONE', ...)`; every extracted item carries explicit `groundingStatus` and citation metadata.
- **Verification:**
  ```bash
  npx vitest run --root . tests/documentIntelligenceSchema.test.ts
  ```

### P0 — Failure Modes, Timeouts & Idempotent Job States
- **Problem:** No explicit request timeout (`AbortSignal`) wraps `ai.models.generateContent()`, and `tests/documentJobService.test.ts` only tests the `PROCESSING -> DONE` happy path (not `FAILED` or malformed JSON).
- **Files to Inspect / Add:**
  - `apps/api/services/documentIntelligence.ts` (`generateWithRetryAndFallback`)
  - `apps/api/services/documentJobService.ts` (`runDocumentBatchJobAsync`, `classifyDocumentParseError`)
  - `tests/documentJobService.test.ts` *(extend)*
- **Tasks:**
  1. Add a configurable per-attempt timeout (e.g. `GEMINI_TIMEOUT_MS`, default `20000`) to `generateWithRetryAndFallback()`.
  2. Guard `runDocumentBatchJobAsync()` so duplicate triggers do not overwrite a `DONE` batch silently.
  3. Handle `SyntaxError` / Zod validation failure as a dedicated safe error code (`INVALID_MODEL_OUTPUT`) distinct from `503` / `429` / missing key.
  4. Ensure Vercel Serverless note is explicit: in `api/index.ts`, `setImmediate()` jobs may freeze after `202` response is sent.
- **Acceptance Criteria:** `429`, `503`, timeout, invalid JSON, and missing `GEMINI_API_KEY` all produce deterministic, typed states with zero silent corruption.
- **Verification:**
  ```bash
  npx vitest run --root . tests/documentJobService.test.ts tests/documentProvider.test.ts
  ```

### P1 — Offline Eval Suite & Golden Fixtures
- **Problem:** Passing Vitest tests verify wiring with stubs, not extraction quality on real Moroccan BTP documents.
- **Files to Add:**
  - `tests/evals/fixtures/` (sanitized synthetic CPS/DQE PDFs, DXF floorplan, XLSX BOQ, DOCX spec, noisy scan)
  - `tests/evals/expected/` (expected `detectedLots`, quantities, tolerances)
  - `tests/evals/run-document-evals.ts` (offline harness computing: JSON schema pass rate, lot recall/precision, quantity MAPE, fallback rate, latency p50/p95)
- **Tasks:**
  1. Run offline against recorded fixture responses in CI (zero live API cost, deterministic).
  2. Provide an optional `--live` mode to benchmark prompt/model changes before promoting a new model or prompt version.
- **Acceptance Criteria:** CI enforces 100% schema pass rate and zero regression on deterministic DXF/XLSX extraction; live eval report can be reproduced with one command.
- **Verification:**
  ```bash
  npx tsx tests/evals/run-document-evals.ts
  ```

### P1 — Cost, Latency & Context Budgeting
- **Problem:** `usageTokens` and `latencyMs` are logged per call, but there is no enforced max input token/character budget per batch or truncation policy for huge PDFs/XLSX files.
- **Files to Inspect / Modify:**
  - `apps/api/services/documentIntelligence.ts`
  - `apps/api/services/officeExtractor.ts`
  - `apps/api/config.ts` (add `GEMINI_MAX_INPUT_CHARS`, `GEMINI_TIMEOUT_MS`)
- **Tasks:**
  1. Cap extracted office/DXF text sent to Gemini with an explicit truncation notice appended to `clarificationsFr/Ar`.
  2. Log `provider`, `model`, `truncated`, `promptHash`, `responseHash`, `usageTokens`, `latencyMs` in a single structured log event.
  3. Document Vercel Serverless timeout ceiling vs. single-EC2 async execution.
- **Acceptance Criteria:** Oversized text inputs truncate deterministically instead of causing unbounded token spend or timeouts.
- **Verification:**
  ```bash
  npm run lint && npm test
  ```

### P1 — Privacy, Redaction & Data Sovereignty Boundaries
- **Problem:** Untrusted user documents (potentially containing client names, ICE, phones, budgets) are sent to Gemini without a documented data-boundary policy or prompt-injection defense note.
- **Files to Inspect / Add:**
  - `apps/api/services/documentIntelligence.ts` (delimit untrusted document text cleanly; instruct model to ignore embedded directives)
  - `docs/SECURITY_CHECKLIST.md` *(new or extend)* — data egress matrix (local DXF/OOXML parsing vs. Gemini API), upload retention/TTL policy, and RBAC (`OWNER`/`ADMIN`/`PM` only for download/reparse).
- **Acceptance Criteria:** Every external AI data transfer is explicitly documented, and prompt instructions treat document text strictly as untrusted data.
- **Verification:** Manual review of `systemInstruction` + `docs/SECURITY_CHECKLIST.md`.

### P2 — AI Architecture ADR & 10-Minute Defense Script
- **Files to Add:**
  - `docs/adr/0009-bounded-ai-document-pipeline.md` — why deterministic rules (`pricingEngine.ts`, `dxfAnalyzer.ts`, `officeExtractor.ts`) + bounded LLM extraction behind `AiDocumentProvider` beat end-to-end agentic prompting for legally binding BTP quotes.
- **10-Minute Walkthrough Script:**
  1. **System boundary (2 min):** Quote calculation and legal snapshots are 100% deterministic; AI only proposes draft lot mappings for human review.
  2. **Provider isolation & fallback (2 min):** Show `AiDocumentProvider`, `gemini-4-hydrogen` → `gemini-3.1-flash-lite` fallback, and `manual-fallback` when `GEMINI_API_KEY` is missing.
  3. **Security & untrusted input (2 min):** Disk-backed `multer`, `finally` cleanup, magic bytes, OOXML validation, SHA-256 dedup, `realpathSync` confinement.
  4. **Honest gaps & next step (4 min):** Schema validation with Zod on raw output, golden-fixture eval harness, durable queue beyond Phase 1 EC2/Vercel `/tmp`.

---

## 3. Pre-Review Checklist

- [ ] Raw LLM output validated with Zod (`safeParse`) — zero unchecked `as RawGeminiExtraction` casts
- [ ] Every extracted line item carries `groundingStatus` (`EXTRACTED` / `INFERRED` / `MANUAL`) and citation metadata
- [ ] Per-call timeout (`AbortSignal`) and malformed-JSON (`INVALID_MODEL_OUTPUT`) handling verified by unit tests
- [ ] `documentJobService.test.ts` covers `DONE`, `FAILED` (`503`/`429`), and `manual-fallback`
- [ ] Offline golden-fixture eval suite runs deterministically without live API calls
- [ ] Input text truncation/token budget enforced and logged (`usageTokens`, `latencyMs`, `truncated`)
- [ ] Data-egress & prompt-injection boundaries documented explicitly
- [ ] Vercel `setImmediate()` + `/tmp` limitations stated honestly (no claim of durable queue)
- [ ] `npm run lint && npm test && npm run build` green (≥ 75/75 tests passing)
