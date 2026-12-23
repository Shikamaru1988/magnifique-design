# Documentation Index

Central navigation for **MAGNIFIQUE DESIGN** technical documentation.

## Core Documentation
- **[Architecture](architecture.md)** — Monolith structure and module boundaries.
- **[Deployment Runbook](deployment.md)** — Phase 1 EC2 target, `build-release.sh`, `install-release.sh`, `rollback-release.sh`, `preflight-storage.sh`, and `local-production.sh`.
- **[Manual E2E Test Guide](e2e-test-guide.md)** — Step-by-step browser QA using `bash scripts/local-production.sh preview`.

## Decisions, Guides & Archive
- **[ADR 0001 — Single Repo Layout](adr/0001-keep-single-repo-layout.md)**
- **[ADR 0001 — Deployment Target](adr/0001-deployment-target.md)**
- **[ADR 0002 — Code Splitting & Server-Only Deps](adr/0002-code-splitting-and-server-only-deps.md)**
- **[ADR 0002 — Deferred Observability Stack](adr/0002-deferred-observability-stack.md)**
- **[Observability Gaps](observability-gaps.md)**
- **[Guides](guides/github-to-aws.md)**
- **[Historical Documentation Archive](archive/README.md)** — Audits, roadmaps, and migration studies.

## Status Legend
- **IMPLEMENTED:** Code or script exists in the repository.
- **TESTED LOCALLY:** Verified in isolated local `/tmp` or Vitest runs.
- **PLANNED / NOT VERIFIED:** Target EC2/EBS/systemd behavior or future Phase 2/3 scope.
