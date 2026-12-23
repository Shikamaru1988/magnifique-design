# BACKLOG — MAGNIFIQUE DESIGN

Out-of-scope findings recorded during the production-hardening passes. None block deployment, and none were altered outside the authorized scope.

## Execution Blockers (Current Session — Status)
- [x] **Gap 1 (P0.4 — Code-splitting & `/` budget):** Entry chunk measured `179.55 kB` raw / `55.82 kB` gzip → `170,836 B` raw / `52,946 B` gzip (`index-CYThe0mX.js`); preloaded `/` JS total `402,445 B` raw / **`125,693 B` gzip (`122.75 KiB`, `≤ 400 KB` gzip)**. `vendor-jspdf`/`vendor-qrcode`/`vendor-html2canvas`/`vendor-canvg` lazy-loaded via `pdfExport.ts`; `dxf-parser`, `zod`, and `firebase-admin` are server-only (`0` hits in `dist/assets/*.js`); `firebase/auth` + `firebase/firestore` are isolated strictly to `/portal` and `/admin` (zero functional edits to `/admin`). Remaining initial-chunk contributors listed below.
- [x] **Gap 2 (P0.3 — Legacy JPEGs cleanup):** Audited `src/`, `server/`, `public/`, `index.html`, and `vite.config.ts` — `0` asset references to `src/assets/images/*.jpg` (remaining `.jpg` hits are upload extension/MIME validators only). Deleted all 15 JPEGs (`src/assets/` removed) and removed `copy-unbundled-src-assets` from `vite.config.ts`. `public/images/` holds **`40` `.webp` files (`0` non-WebP)**; all 15 routes verified in headless Chrome 155 (`0` broken, `100%` `.webp`).
- [x] **Gap 3 (P2.1 — FR editorial audit, `ar.ts` untouched):** Full `src/shared/i18n/fr.ts` audited (`8` edits + trailing newline trimmed; `docs/archive/patches/gap-3-fr-editorial.patch`). `ar.ts` untouched; **11 keys queued for AR review** below. Parity verified without altering `tests/i18n.test.ts` (`497/497` keys; earlier `540` referred to closing line `540`, `wc -l`: `542` `fr.ts` / `543` `ar.ts`).
- [x] **Phase 1/2 (Clean Architecture, GitHub Standards & Freeze `v0.1.0`):** Git initialized, `.gitignore` / `.editorconfig` / `.gitattributes` configured, historical Gaps 1–4 patches archived in `docs/archive/patches/`, root governance docs + `.github/` + `docs/` + `templates/` added (ADR 0001 keeps single-repo layout to protect verified chunks/routes). Pending owner actions: confirm final `LICENSE`, replace placeholder `@magnifique-design/*` handles in `.github/CODEOWNERS`, configure remote URL for push.
- [x] **Phase 2/2 (GitHub → AWS Deployment Pack):** Added `docs/adr/0001-deployment-target.md` (S3 + CloudFront & ECR / ECS Fargate; App Runner excluded), `infra/Dockerfile.api`, `infra/Dockerfile.web`, `infra/nginx.web.conf`, `.dockerignore`, updated `docker-compose.yml`, read-only `GET /api/v1/ready`, `.github/workflows/deploy-aws.yml` (OIDC, zero static keys), `.github/workflows/release.yml`, and `docs/deployment.md`.
- [ ] **External Go-Live Prerequisites (AWS / HTTPS):**
  - Provision Route 53 / DNS records, ACM certificates (`us-east-1` for CloudFront + target region for ALB), private S3 SPA bucket + CloudFront OAC, ECR repo, ECS Fargate cluster/service, and Secrets Manager entries (`GEMINI_API_KEY`, `ADMIN_PASSCODE`, `ADMIN_SESSION_SECRET`).
  - Create AWS IAM OIDC Identity Provider & `AWS_DEPLOY_ROLE_ARN` trust policy, then set GitHub Environment variables listed in `docs/deployment.md`.
  - Push `main` + tag `v0.1.0` to GitHub and verify first `deploy-aws.yml` + `release.yml` run.
  - Run desktop Lighthouse, `@axe-core/cli`, and field INP collection against the live HTTPS URL.
- [ ] **Gap 4 (Verification — split status):**
  - [x] **Real-browser responsive & CWV (Chrome 155 headless CDP):** `375/768/1024/1440` × `/`, `/expertises`, `/configurateur`, `/contact`, `/audit` (`20/20`, `0` horizontal overflow, `0` console exceptions, mobile drawer closes on route change, no `/configurateur` sticky/mobile-bar overlap). CLS fixed via `min-h-[85vh]` (`0.0007` `/`, `0.0224` `/expertises`, `0.0017` `/configurateur`). Manual WCAG luminance math on 20 pairs (`5.61:1`–`17.74:1`).
  - [ ] **`BLOCKED` — Desktop Lighthouse CLI / axe CLI / Field INP:** `npm ls lighthouse` → `(empty)` (exit `1`); `npx --yes --offline lighthouse@12` → `ENOTCACHED` (exit `1`); `npx --no-install lighthouse` → canceled missing `lighthouse@13.9.1` (exit `1`); `npx --yes --offline axe` → `ENOTCACHED` (exit `1`). Field INP requires CrUX/real user telemetry (lab TBT proxy recorded in `/audit.json`).

## Resolved in Latest Pass (Gaps 1–4)
- **`MATERIALS_SEED` / `PARTNERS_SEED` split off `/` (Gap 1, `docs/archive/patches/gap-1-code-splitting.patch`)**: Lazy-loaded via dynamic `import()` in `src/App.tsx`; data moved into `materialsSeed-5K12kT7P.js` (`9,302 B` raw / `3,449 B` gzip). Entry chunk dropped from `179.55 kB` (`55.82 kB` gzip) to `170,836 B` (`52,946 B` zlib-9 gzip). Initial `/` preloaded JS total: **`402,445 B` raw / `125,693 B` gzip (`122.75 KiB`, budget `≤ 400 KB` gzip)**. Reconciled earlier `1 959 KB` figure as total RAW JS across all chunks (`2,011,181 B` across 27 chunks).
- **Legacy JPEGs & Vite copy plugin removed (Gap 2, `docs/archive/patches/gap-2-legacy-jpegs.patch`)**: Deleted all 15 unreferenced `/src/assets/images/*.jpg` files and removed `copy-unbundled-src-assets` from `vite.config.ts`. `dist/` dropped from `15M` to **`4.0M`** (`dist/assets: 2.1M`, `dist/images: 1.9M`, `dist/brand: 55K`, `dist/.vite: 7.5K`, `dist/index.html: 2.5K`, `dist/manifest.webmanifest: 1.0K`). All 15 routes verified rendered in headless Chrome 155 (`naturalWidth > 0`, 100% `.webp`, 0 broken).
- **FR editorial polish (Gap 3, `docs/archive/patches/gap-3-fr-editorial.patch`)**: 8 surgical edits in `src/shared/i18n/fr.ts` + 1 trailing newline trimmed (`ar.ts` untouched; `tests/i18n.test.ts` 2/2 passed).
- **CLS fix on lazy routes (Gap 4, `docs/archive/patches/gap-4-cls-fix.patch`)**: Added `min-h-[85vh]` to `RouteLoadingFallback` in `src/App.tsx`. Headless Chrome CDP CLS dropped from `0.3953` → `0.0224` on `/expertises` and `0.0980` → `0.0017` on `/configurateur` (`/` remained `0.0007`).

## Remaining Initial Chunk Residuals (`dist/assets/index-CYThe0mX.js`, `170,836 B` raw / `52,946 B` gzip)
- `src/shared/i18n/ar.ts` (`40,494 B` source) & `src/shared/i18n/fr.ts` (`33,358 B` source): bundled synchronously so FR↔AR switching is instant without flicker or touching frozen `/admin` components.
- `src/shared/lotsSeed.ts` (`32,756 B` source): required synchronously on `/` to render the 11-lot catalog grid with zero loading flash / offline fallback.
- `src/shared/catalogData.ts` (`6,788 B` source): `DEFAULT_PUBLIC_SETTINGS` and `REALIZATIONS_SEED` required on `/`.
- Note on `authMessages-ZRY3Nz9F.js` (`5,268 B` raw / `2,180 B` gzip): Rolldown grouped `src/lib/firebase.ts` into this shared chunk, giving it static edges to `firebase-auth` and `firebase-firestore`; both remain strictly isolated to `/portal` and `/admin` (never loaded on `/`, `/expertises`, `/audit`, `/configurateur`, or `/contact`).

## i18n Parity & Arabic Review (`src/shared/i18n/ar.ts`)
- **Parity discrepancy note**: Actual dictionary size is **497 FR keys / 497 AR keys** (`0` missing keys either way; verified by `tests/i18n.test.ts`). `wc -l`: `542` lines (`fr.ts`), `543` lines (`ar.ts`). The earlier `540` count reflected the file's closing line (`540`), not its key count.
- **French punctuation convention preserved**: `asciiSpaceBeforeColon: 21` and `asciiSpaceBeforeQuestion: 8` use ASCII space (`U+0020`) rather than narrow non-breaking space (`U+202F`) to stay consistent across the entire repo. `admin.companyCertificatesPlaceholder` triggers a naive colon regex on `ISO 9001:2015` (standard identifier, false positive).
- Per instructions, **`src/shared/i18n/ar.ts` was NOT modified**. Please review these **11 keys** in Arabic following FR editorial edits in `src/shared/i18n/fr.ts`:
  - **Prior pass (colon spacing `ex:` / `Ex:` → `ex :` / `Ex :`)**:
    - `admin.companyCertificatesPlaceholder`
    - `admin.visaReviewerPlaceholder`
    - `admin.reservesZonePlaceholder`
  - **Gap 3 pass (apostrophes, unit spacing, orthography, casing)**:
    - `brand.tagline` (`L'` → `L’`)
    - `footer.newsletterSubmit` (`S'` → `S’`)
    - `home.statsSla` (`24h à 72h` → `24 h à 72 h`)
    - `faq.a3` (`Indicatif/Plans/Expert` → lowercase; `24h/48h/72h` → `24 h/48 h/72 h`)
    - `admin.reparseDoc` (`Ré-analyser` → `Réanalyser`)
    - `contact.sent` (`24h` → `24 h`)
    - `materials.compareTitle` (`côte-à-côte` → `côte à côte`)
    - `materials.compareSelectHint` (`côte-à-côte` → `côte à côte`)

## Visual Observations from Headless Screenshots (`/` @ `375/768/1024/1440`)
- **`375px` proof strip**: KPI titles wrap cleanly to 2 lines (`11 lots / maîtrisés`, `24 h à / 72 h`, `0 % imprévu / opaque`), while adjacent descriptions truncate with `…` (also slight `façade…` truncation at `1440px` col 1). Consider relaxing `line-clamp` / stacking label above caption on narrow mobile.
- **Header SVG wordmark**: Renders `DESIGNE` under `MAGNIFIQUE` — flagged for brand-owner review only (NOT modified per no-brand-rename rule).

## Blocked / Pending External Verification
- **Lighthouse CLI (Perf / A11y)**: `BLOCKED` — `npm ls lighthouse` returned `(empty)` (exit 1); `npx --yes --offline lighthouse@12 http://localhost:3000/ --preset=desktop --quiet` returned `npm error code ENOTCACHED` (exit 1). Run against a live HTTPS production deployment.
- **axe CLI**: `BLOCKED` — `npx --yes --offline axe http://localhost:3000/` returned `npm error code ENOTCACHED` (exit 1). Contrast verified manually via WCAG 2.1 luminance math on 20 key pairs (`5.61:1`–`17.74:1`, all `>= 4.5:1`).
- **Field INP**: `BLOCKED` — requires real user interaction telemetry / CrUX or interactive Lighthouse timespan. Lab proxy (TBT via CDP `longtask` on dev server): `/` `132 ms` (4 long tasks; prior run `659 ms`), `/expertises` `23 ms` (1; prior `161 ms`), `/configurateur` `0 ms` (0; prior `8 ms`).
- **Production LCP**: Recorded lab LCP on `localhost:3000` dev server (`/` `716ms`, prior `1552ms`; `/expertises` `264ms`, prior `824ms` / `348ms`; `/configurateur` `416ms`, prior `580ms` / `436ms`); re-measure against production `vite build` + HTTPS CDN.

## Security & Secrets Hardening
- **`server/middleware/auth.ts`**: Remove default fallback passcode (`admin123456`) and fallback owner email in production (`NODE_ENV=production`); require explicit `ADMIN_PASSCODE`, `ADMIN_SESSION_SECRET`, and `ADMIN_BOOTSTRAP_EMAILS` env vars and fail closed if missing.
- **Persistent session secret**: Configure a persistent `ADMIN_SESSION_SECRET` so active admin sessions survive deploys/restarts.
- **CSP tightening**: Replace `'unsafe-inline'` in `style-src` if inline `accentColor` styling is migrated solely to CSS custom properties.

## Minor Asset & Code Cleanup
- **Opaque asset `public/assets/aistudio/Paste_December_06__2026_-_10_18PM_1832a63f` (33,308 B)**: Verify whether referenced externally; remove if obsolete.
- **Unused dependency `motion@12.23.24`**: 0 imports in `src/`. Remove in a future dependency cleanup PR.
- **Decorative SVG stroke in `src/components/materials/ThicknessSectionPreview.tsx:274`**: `stroke="#D97706"` is a technical cross-section illustration line (not UI text).
- **Hardcoded non-status surface/border hexes**: Components outside status tokens still use `bg-white dark:bg-[#14171F]` / `border-[#E5E2DC] dark:border-[#232834]`; can be gradually unified onto `md-card` / `var(--md-*)`.

## Business Data Verification (`src/shared/catalogData.ts`)
- Confirm and replace placeholder/TODO values before public launch:
  - `email`: `contact@magnifiquedesign.ma`
  - `ice`: `002847193000048`
  - `rc`: `RC Oujda 38412`
- **Firestore data migration**: Update any existing Firestore `settings.heroImageUrl` or `realizations` documents still pointing to legacy `/src/assets/images/*.jpg` URLs to `/images/hero/hero_finishing_villa.webp` and `/images/realizations/*.webp`.
- **Analytics consent UI**: `src/lib/analytics.ts` defaults to `'denied'` with zero cookies; add a compact opt-in toggle when ready to enable anonymous event collection.

## Observability & Operations Roadmap (`docs/observability-gaps.md` · `docs/adr/0002-deferred-observability-stack.md`)

| ID | Missing Component | Open-Source Option | Commercial / Managed Option | Entry Criterion | Status |
|---|---|---|---|---|---|
| `OBS-01` | Structured HTTP access logs (`method`, `path`, `status`, `durationMs`, `correlationId`) | Custom Express middleware / `pino-http` | CloudWatch Logs (`awslogs` driver) | Phase 1 — before public launch | `PLANNED / NOT_INSTALLED` |
| `OBS-02` | Centralized log retention & search | Vector / Alloy → Grafana Loki (S3 backend) | CloudWatch Logs (Phase 1) / Splunk Cloud (Phase 3) | Phase 1 (CW) / `> 50k` req/day (Loki/Splunk) | `PLANNED / NOT_INSTALLED` |
| `OBS-03` | Application metrics & dashboards (latency p95/p99, quotes, Gemini errors) | `prom-client` → Prometheus → Grafana | CloudWatch Metrics / Datadog | Phase 2 — sustained prod traffic | `PLANNED / NOT_INSTALLED` |
| `OBS-04` | Distributed tracing (Express + Gemini + S3/DynamoDB) | OpenTelemetry → Grafana Tempo | AWS X-Ray / Datadog APM | Phase 2 — multi-step latency debugging | `PLANNED / NOT_INSTALLED` |
| `OBS-05` | Error tracking (Express + React `ErrorBoundary`) | GlitchTip (self-hosted) | Sentry | Phase 1/2 — first external users | `PLANNED / NOT_INSTALLED` |
| `OBS-06` | Alerts, SLOs & error-budget policy (`5xx`, `/api/v1/ready`, `admin_passcode_rejected`) | Alertmanager → Slack/email | CloudWatch Alarms → SNS (Phase 1) / PagerDuty | Phase 1 — before public launch | `PLANNED / NOT_INSTALLED` |
| `OBS-07` | Real-user Web Vitals (LCP, CLS, field INP) | `web-vitals` → custom endpoint | CrUX / Sentry Performance / Datadog RUM | Phase 2 — post-HTTPS launch (28d window) | `PLANNED / NOT_INSTALLED` |
| `OBS-08` | SIEM audit correlation (`admin_*`, RBAC, auth spikes) | Wazuh / OpenSearch Security | Splunk Cloud / AWS Security Hub | Phase 3 — public tenders / ISO 27001 / SOC 2 | `PLANNED / NOT_INSTALLED` |

