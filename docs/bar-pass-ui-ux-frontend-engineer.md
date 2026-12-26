# Bar to Pass Senior UI/UX & Frontend Engineer Review — MAGNIFIQUE DESIGN

**Branch:** `feature/antigravity-release-engineering`  
**Current Baseline:**
- Frontend: `apps/web/` (React 19, Vite 8, TypeScript strict, Tailwind CSS v4, bilingual FR/AR RTL with verified key parity)
- Styling: `apps/web/src/index.css` (`--md-*` light/dark tokens, `prefers-reduced-motion`, 44px mobile form controls, `:focus-visible` outlines, **0** physical `ml-`/`mr-`/`pl-`/`pr-`/`text-left`/`text-right` classes in `apps/web/src/`)
- Code-splitting: lazy-loaded routes in `apps/web/src/App.tsx`; dynamic `jspdf` + `qrcode` imports in `apps/web/src/lib/pdfExport.ts`; `vite build` passes in ~0.8s
- Oversized modules: `AdminSettingsTab.tsx` (724L), `AdminProjectsTab.tsx` (702L), `AdminPage.tsx` (521L), `pdfExport.ts` (496L), `PortalPage.tsx` (483L), `ConfiguratorPage.tsx` (413L)
- Tests: 20/20 Vitest files (75/75 tests) passing — mostly API/domain/i18n; **0 React component / Playwright browser tests**

**Core Question:** *What is missing for a senior/staff UI/UX & Frontend Engineer to evaluate this as production-grade frontend engineering and design craft, not just a working prototype?*

---

## 1. Executive Scorecard (UI/UX & Frontend Engineer Bar vs. Current State)

| Dimension | Current State | Production Frontend Bar | Gap |
|---|---|---|---|
| **Component Architecture & Maintainability** | Route-level lazy splitting works, **but** 6 files exceed 400–720 lines and 4 admin tabs dual-write to Firestore | Focused components (≤ 250–300L), single Express API source of truth, clean container/presentational split | **P0** |
| **Async States & Error UX** | Basic error messages exist; `409 QUOTE_IMMUTABLE`, `413` upload limits, and `manual-fallback` need unified UX handling | Explicit loading, empty, error, offline, and degraded-AI states with localized FR/AR copy and actionable recovery | **P0** |
| **Design System & Visual Consistency** | Strong `--md-*` tokens in `index.css`; repeated inline Tailwind border/color literals (`#E5E2DC`, `#232834`) in admin/portal | Consistent semantic tokens everywhere (zero stray hex literals) and uniform card/badge/table spacing | **P1** |
| **Bilingual FR/AR & RTL Fidelity** | Verified FR/AR key parity (`tests/i18n.test.ts`), `dir="rtl"` on `PortalProjectView`, `0` physical `ml-`/`mr-` classes | Verified bidi isolation (`dir="ltr"`) on numbers/prices/refs (`MD-YYYY-NNNN`), Arabic PDF parity, live RTL visual QA | **P1** |
| **Accessibility (WCAG 2.1 AA)** | `aria-label` on navs, `:focus-visible`, `prefers-reduced-motion`, 44px mobile inputs | Verified focus traps on modals/drawers, `aria-live` on async document jobs, full keyboard pass, axe-core/Lighthouse audit | **P1** |
| **Performance & Bundle Hygiene** | `vite build` ~0.8s, good route splitting, dynamic `jspdf`/`qrcode` | Lazy-load heavy admin tabs individually; verify Core Web Vitals (LCP/CLS/INP) on real browser build | **P2** |
| **Frontend Testing Coverage** | `tests/i18n.test.ts` + backend Vitest suite (75/75 PASS) | React Testing Library component tests + Playwright smoke flow (quote, RTL toggle, immutable `409`, admin login) | **P2** |

---

## 2. Exact Gaps Blocking Frontend / UI-UX Approval (P0 / P1 / P2)

### P0 — Component Decomposition & State Discipline
- **Target Files:**
  - `apps/web/src/components/admin/AdminSettingsTab.tsx` (724L) → split into `settings/{IdentitySection,ContactSection,HeroSection,PricingSection,CertsSection}.tsx`
  - `apps/web/src/components/admin/AdminProjectsTab.tsx` (702L) → split into `projects/{ProjectList,ProjectDetail,SiteLogForm,MilestonesSection}.tsx`
  - `apps/web/src/lib/pdfExport.ts` (496L) → split into `pdf/{pdfPrimitives,quotePdf,receptionPdf}.ts`
  - Remove `sync*ToFirestore()` calls from `AdminQuotesTab.tsx`, `AdminCatalogTab.tsx`, `AdminSettingsTab.tsx`, `AdminRealizationsTab.tsx`
- **Tasks:**
  1. Decompose each >400-line module into cohesive units with typed props (zero logic changes).
  2. Delete browser-side Firestore dual-writes so UI state always reflects the Express API response.
  3. Extract shared form-state/error helpers to avoid duplicated `saving`/`savedMsg`/`errorMsg` boilerplate across tabs.
- **Acceptance Criteria:** No admin tab or PDF module exceeds ~300 lines; zero `sync*ToFirestore` calls remain; `tsc --noEmit`, `npm test`, and `vite build` stay green.
- **Verification:**
  ```bash
  ! grep -rn "sync.*ToFirestore" apps/web/src/
  npm run lint && npm test && npm run build
  ```

### P0 — Loading, Empty, Error & Fallback UX
- **Target Files:**
  - `apps/web/src/components/admin/AdminQuotesTab.tsx`
  - `apps/web/src/components/admin/AdminDocumentsTab.tsx`
  - `apps/web/src/components/configurator/EstimateSummaryPanel.tsx`
  - `apps/web/src/pages/PortalPage.tsx`
- **Tasks:**
  1. Map `409 QUOTE_IMMUTABLE` explicitly in `AdminQuotesTab` to a clear FR/AR banner explaining the quote is locked and guiding the user to create an amendment (*avenant*).
  2. Map `413 FILE_TOO_LARGE` / `BATCH_TOO_LARGE` and `INVALID_FILE_SIGNATURE` to localized upload errors showing the actual size limit.
  3. Render a clear non-blocking banner when document analysis returns `modelUsed: 'manual-fallback'` or `GEMINI_SERVICE_UNAVAILABLE`.
  4. Ensure every list/tab shows an explicit skeleton/loading state and helpful empty state (never a blank panel or silent `catch`).
- **Acceptance Criteria:** Every API error code (`400`, `401`, `403`, `409`, `413`, `429`, `503`) produces clear localized FR/AR UI feedback.
- **Verification:**
  ```bash
  npm test && npm run build
  ```

### P1 — Accessibility (a11y) & Keyboard Navigation
- **Target Files:**
  - `apps/web/src/components/Layout.tsx` (mobile drawer focus trap + `Escape` close + `min-h-[44px]` footer links)
  - `apps/web/src/components/configurator/EstimateSummaryPanel.tsx` (`aria-live="polite"` already present; extend to upload job status polling)
  - `apps/web/src/pages/AdminPage.tsx` (keyboard tab navigation with `role="tablist"` / `aria-selected`)
- **Tasks:**
  1. Verify full keyboard traversal (no mouse) across `/`, `/expertises`, `/configurateur`, `/portal`, and `/admin`.
  2. Confirm focus returns to the trigger button when closing any modal or mobile drawer.
  3. Verify WCAG 2.1 AA color contrast (≥ 4.5:1) in both light and dark modes (especially `--md-warning` / `--md-muted`).
- **Acceptance Criteria:** Zero critical axe-core violations on core routes; full keyboard completion of quote submission and admin passcode login.
- **Verification:** Run live browser audit (Playwright / Lighthouse / axe) once browser tooling is connected.

### P1 — Bilingual FR/AR & True RTL Craft
- **Target Files:**
  - `apps/web/src/components/portal/PortalProjectView.tsx`
  - `apps/web/src/components/configurator/EstimateSummaryPanel.tsx`
  - `apps/web/src/lib/pdfExport.ts`
- **Tasks:**
  1. Wrap monetary amounts (`MAD`), phone numbers, and quote references (`MD-YYYY-NNNN`) in `dir="ltr"` / `unicode-bidi: isolate` when rendered in Arabic RTL mode.
  2. Replace any remaining hardcoded French strings in `PortalProjectView.tsx` (`Lots / Jalons`, `Contrôles qualité`) with FR/AR i18n keys (`tests/i18n.test.ts` enforces parity).
  3. Document explicitly that `jspdf` quote PDFs are currently FR-only (`helvetica` lacks Arabic shaping) unless an embedded Arabic font is added later.
- **Acceptance Criteria:** Zero clipped/reversed numbers or refs in AR mode; `tests/i18n.test.ts` passes with 100% key parity.
- **Verification:**
  ```bash
  npx vitest run --root . tests/i18n.test.ts
  ```

### P1 — Design Tokens & Responsive Polish
- **Target Files:** `apps/web/src/index.css`, `apps/web/src/components/admin/*.tsx`, `apps/web/src/components/portal/*.tsx`
- **Tasks:**
  1. Replace repeated hardcoded hex borders/backgrounds (`#E5E2DC`, `#232834`, `#F8F7F4`, `#0C0E12`) with existing `--md-*` CSS variables (`var(--md-border-subtle)`, `var(--md-canvas)`, `var(--md-surface)`).
  2. Verify table/card reflow at `320px`, `375px`, `430px`, `768px`, `1024px`, `1440px`, and `1920px` (zero horizontal overflow).
- **Acceptance Criteria:** Consistent light/dark surface tokens and usable mobile table/card views across all 7 viewports.
- **Verification:** Live browser screenshot sweep + `npm run build`.

### P2 — Performance & Frontend Tests
- **Files to Add / Update:**
  - `apps/web/src/pages/AdminPage.tsx` — lazy-load individual heavy admin tabs (`AdminSettingsTab`, `AdminProjectsTab`, `AdminMaterialsTab`) so initial `/admin` chunk shrinks below 91 kB.
  - `tests/frontendSmoke.spec.ts` *(Playwright, future)* — smoke flow covering: `/` render, FR ↔ AR RTL toggle, `/expertises` catalogue + pre-audit disclaimer, `/configurateur` quote submit, `/admin` login, and `409 QUOTE_IMMUTABLE` rejection.
- **Acceptance Criteria:** Automated browser smoke test passes against `dist/` served by `apps/api/index.ts`.
- **Verification:**
  ```bash
  npm run build
  ```

---

## 3. Pre-Review Checklist

- [ ] `AdminSettingsTab.tsx`, `AdminProjectsTab.tsx`, and `pdfExport.ts` split into focused modules (≤ ~300L each)
- [ ] Zero browser-side `sync*ToFirestore()` dual-writes remain
- [ ] Explicit FR/AR UX messages for `409 QUOTE_IMMUTABLE`, `413` upload limits, and `manual-fallback` AI state
- [ ] Bidi isolation (`dir="ltr"`) checked on prices, phones, and `MD-YYYY-NNNN` references in AR mode
- [ ] Live visual QA performed in FR/AR + light/dark across `320px`–`1920px` (no horizontal overflow)
- [ ] Keyboard-only pass and focus-trap check completed on mobile drawer & modals
- [ ] `npm run lint && npm test && npm run build` green (≥ 75/75 Vitest tests passing)

### 15-Minute Frontend / UI-UX Walkthrough Talking Points
- [ ] **Design token discipline:** Light/dark `--md-*` CSS variables, `DM Sans` + `Plus Jakarta Sans` + `Cairo` (Arabic), `0` physical `ml-`/`mr-` directional classes.
- [ ] **Pragmatic performance:** Route-level code-splitting + dynamic `jspdf`/`qrcode` imports keep `/` lean while preserving zero-dependency runtime.
- [ ] **Domain-first UX:** Explicit *"estimation pré-audit avant métré / CPS"* disclaimers, immutable `ACCEPTED` quote snapshots with SHA-256 QR verification, and RTL client portal for progress, photos, and reserves.
- [ ] **Honest gaps:** No React Testing Library / Playwright browser suite yet, FR-only `jspdf` font rendering, and ongoing decomposition of the two largest admin tabs.
