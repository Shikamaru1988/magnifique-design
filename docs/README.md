# Documentation Index

Central navigation for **MAGNIFIQUE DESIGN** technical documentation.

## Core Documentation
- **[PRD](PRD.md)** — Product vision, roles, MVP scope, and out-of-scope items.
- **[Architecture](architecture.md)** — Monolith structure and module boundaries.
- **[API Contracts](API_CONTRACTS.md)** — Express `v1` endpoints and Zod contracts.
- **[Deployment Runbook](deployment.md)** — Phase 1 EC2 target, `build-release.sh`, `install-release.sh`, `rollback-release.sh`, `preflight-storage.sh`, and `local-production.sh`.
- **[Manual E2E Test Guide](e2e-test-guide.md)** — Step-by-step browser QA using `bash scripts/local-production.sh preview`.
- **[Pilot Case Study](CASE_STUDY_PILOT.md)** — POC-to-MVP engineering decisions and verification baseline.

## Decisions, Guides & Archive
- **[ADR 0001 — Deployment Target](adr/0001-deployment-target.md)**
- **[ADR 0002 — Single Repo Layout](adr/0002-keep-single-repo-layout.md)**
- **[ADR 0003 — Code Splitting & Server-Only Deps](adr/0003-code-splitting-and-server-only-deps.md)**
- **[ADR 0004 — Deferred Observability Stack](adr/0004-deferred-observability-stack.md)**
- **[ADR 0005 — Modular Monolith Layout](adr/0005-modular-monolith-layout.md)**
- **[ADR 0006 — Server-Side Pricing & Immutable Quotes](adr/0006-server-pricing-and-immutable-quotes.md)**
- **[ADR 0007 — Vercel Ephemeral Storage Boundary](adr/0007-vercel-ephemeral-storage-boundary.md)**
- **[ADR 0008 — Single Write Authority & Auth Boundary](adr/0008-single-write-source-and-auth-boundary.md)**
- **[Observability Gaps](observability-gaps.md)**
- **[Guides](guides/github-to-aws.md)**
- **[Historical Documentation Archive](archive/README.md)** — Audits, roadmaps, and migration studies.

## Status Legend
- **IMPLEMENTED:** Code or script exists in the repository.
- **TESTED LOCALLY:** Verified in isolated local `/tmp` or Vitest runs.
- **PLANNED / NOT VERIFIED:** Target EC2/EBS/systemd behavior or future Phase 2/3 scope.
