# Product Requirements Document (PRD) — MAGNIFIQUE DESIGN

**Version:** `0.1.0` (Phase 1 Monolith MVP)  
**Languages:** French (`fr`, LTR) & Arabic (`ar`, RTL) with verified key parity (`tests/i18n.test.ts`).

---

## 1. Product Vision
MAGNIFIQUE DESIGN is a B2B commercial web application for a construction finishing and façade company in Morocco. It covers the full workflow from prospect discovery to quote issuance, approval, and site execution tracking (*Diagnostic Chantier*).

## 2. Core User Roles
- **Prospect / Public Visitor:** Browses the 11-lot catalogue, materials library, and realizations; configures a project; uploads optional DCE documents; submits a quote request or contact inquiry.
- **Client:** Views quote receipts and project progress through token-gated or verified-email portal routes (`/portal`).
- **Staff (`OWNER`, `ADMIN`, `PM`, `SALES`, `VIEWER`):** Manages quotes, catalogue/ouvrages, materials, partners, realizations, documents, site logs, checkpoints, reserves, reception, and settings via `/admin`.

## 3. MVP Scope (Implemented & Verified)
- **P0 — Commercial Core:**
  - 11-lot public catalogue (`/expertises`, `/expertises/:slug`) without leaking internal unit prices.
  - Guided configurator & draft save/resume (`/configurateur`).
  - Server-side pricing engine (`server/pricingEngine.ts`, TVA 20%, supply vs labor multiplier `0.55`).
  - Sequential quote numbering (`MD-YYYY-NNNN`), amendment quotes (`parentQuoteRef`), and validity tracking.
  - Immutable `approvedSnapshot` on `ACCEPTED` quotes (HT/TVA/TTC, TVA rate, legal mentions, SHA-256 `integrityHash`) with `409 QUOTE_IMMUTABLE` guard (`server/services/quoteService.ts`).
  - Client-side PDF + QR export (`src/lib/pdfExport.ts`) reading frozen `approvedSnapshot`.
  - Fail-fast production admin auth (`ADMIN_SESSION_SECRET` ≥ 32 chars, non-default `ADMIN_PASSCODE` ≥ 12 chars) and audit logging.
- **P1 — Operations & Portal:**
  - Contact/newsletter lead capture.
  - Project conversion (`DC-YYYY-NNNN`), milestones, site logs with photo uploads, quality checkpoints, reserves, and reception PV.
  - Disk-backed `multer` uploads (`TEMP_UPLOAD_DIR`) with `finally` cleanup, magic-byte validation, OOXML checks, SHA-256 deduplication, and `realpathSync` confinement.
- **P2 — AI Document Pipeline:**
  - `AiDocumentProvider` abstraction (`server/services/documentIntelligence.ts`) with Gemini adapter (retry + `gemini-3.1-flash-lite` fallback) and deterministic `manual-fallback` when `GEMINI_API_KEY` is absent.

## 4. Explicitly Out of Scope (Phase 1)
- Microservices / `.NET` / `Python FastAPI` extraction (Phase 2).
- Mandatory `DynamoDB` / `S3` / `ECS` deployment (Phase 3).
- Multi-tenant SaaS billing.
