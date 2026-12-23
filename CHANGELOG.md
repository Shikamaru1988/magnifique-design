# Changelog

All notable changes to **MAGNIFIQUE DESIGN** are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and Semantic Versioning.

## [Unreleased] — Release Artifact & EC2 Readiness
- Added `scripts/build-release.sh` (reproducible tarball + `.sha256` + `RELEASE_MANIFEST.json` on `Node.js >=24.12.0`).
- Added `scripts/install-release.sh` and `scripts/rollback-release.sh` for `/opt/magnifique-design/releases/` + `.data` symlink management.
- Added `.github/workflows/release-artifact.yml` (tag-triggered artifact build & upload; no auto-deploy).

## [0.1.0-local-accepted] — 2026-12-23 (Local Freeze)

### Added
- Production auth fail-fast validation (`validateProductionAuthConfig` in `server/middleware/auth.ts`) requiring `ADMIN_SESSION_SECRET` (≥ 32 chars) and non-default `ADMIN_PASSCODE` (≥ 12 chars) in `NODE_ENV=production`.
- `package-lock.json` generated on Node.js / npm.
- Persistent storage preflight script (`scripts/preflight-storage.sh`) and `systemd` unit (`infra/magnifique-design.service` with `RequiresMountsFor=/var/lib/magnifique-design`).
- One-command local production acceptance & browser preview script (`scripts/local-production.sh` supporting `test`, `preview`, `status`, `stop`, `clean`).
- Manual E2E testing guide (`docs/e2e-test-guide.md`).
- Automated tests: `tests/authProduction.test.ts` and `tests/readiness.test.ts`.

### Known Limitations / Remaining EC2 Verification
- Live EC2 EBS mount (`mountpoint`) and `systemd` startup not yet verified on a target EC2 host.
- GitHub issue synchronization (`#7`, `#28`) pending `gh` CLI availability.

### Changed
- Moved `tsx` to `dependencies` and frontend/build/test packages to `devDependencies` in `package.json`; removed unused direct `esbuild` dependency.
- Made `vite` a dynamic development-only import in `server.ts`.
- Updated `GET /api/v1/ready` (`server/routes/publicRoutes.ts`) to verify store initialization and `.data` `R_OK | W_OK` accessibility (for `json` driver) instead of public lot count.
- Updated `docs/deployment.md` to document the 3-phase architecture (Phase 1: single EC2 monolith + local JSON/uploads; Phase 2/3: planned).

## [0.1.0] — 2026-12-23
First frozen baseline tag following the production-hardening pass (Gaps 1–4) and repository standardization.

### Added
- Repository hygiene: `.editorconfig`, `.gitattributes`, expanded `.gitignore`.
- Governance & community docs: `LICENSE` (pending owner confirmation), `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CHANGELOG.md`.
- GitHub standards: `.github/ISSUE_TEMPLATE/{bug_report,feature_request,config}.yml`, `PULL_REQUEST_TEMPLATE.md`, `CODEOWNERS`, `dependabot.yml`, `workflows/ci.yml`.
- Architecture & review docs: `docs/architecture.md`, `docs/i18n-review-ar.md` (11 keys queued for AR review), `docs/adr/0001-keep-single-repo-layout.md`, `docs/adr/0002-code-splitting-and-server-only-deps.md`.
- Reusable templates under `templates/` (`adr-template.md`, `release-notes-template.md`, `env.template`).
- Archived historical hardening patches under `docs/archive/patches/`.

### Changed
- **Gap 1 (Code-splitting)**: lazy-loaded `MATERIALS_SEED` / `PARTNERS_SEED` off `/` (`src/App.tsx`); preloaded `/` JS measured at `402,445 B` raw / `125,693 B` gzip (`122.75 KiB`, budget `≤ 400 KB` gzip). `zod`, `dxf-parser`, and `firebase-admin` verified absent from client `dist/assets/*.js`.
- **Gap 2 (Assets)**: removed 15 unused legacy JPEGs (`src/assets/images/*.jpg`) and removed dead `copy-unbundled-src-assets` Vite plugin (`vite.config.ts`); `dist/` dropped from `15M` to `4.0M`; 15/15 routes verified `.webp` (`0` broken).
- **Gap 3 (FR editorial)**: 8 targeted typography/unit/spelling refinements in `src/shared/i18n/fr.ts` (`ar.ts` untouched; `497/497` parity intact in `tests/i18n.test.ts`).
- **Gap 4 (CLS stability)**: added `min-h-[85vh]` to `RouteLoadingFallback` (`src/App.tsx`), lowering CLS from `0.3953` → `0.0224` on `/expertises` and `0.0980` → `0.0017` on `/configurateur` (`/` `0.0007`).
- Updated `audit.json` (added `repository` block), `BACKLOG.md`, and `README.md`.

### Known Blockers / Pending External Verification
- Desktop Lighthouse CLI, axe CLI (`ENOTCACHED` in offline environment), and field INP telemetry.
- Owner confirmation of final `LICENSE` terms, `ADMIN_PASSCODE` production hardening, and 11 Arabic translation reviews.
