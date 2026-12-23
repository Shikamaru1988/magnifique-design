# MAGNIFIQUE DESIGN

Full-stack web application for **MAGNIFIQUE DESIGN** (construction, architectural finishes, material catalog, configurator, client portal, and admin operations).

## Architecture (Phase 1)

- **Frontend:** React 19, TypeScript, Vite 8 (`dist/`)
- **Backend:** Express 4 monolith (`server.ts`, `tsx` runtime) on **Node.js `>=24.12.0`**
- **Persistence:** Local JSON store (`.data/magnifique_store.json`) and local filesystem uploads (`.data/uploads/`)
- **Optional Integrations:** Firebase (client Auth + Firestore sync) and AWS (DynamoDB/S3) are optional and not required for local-first operation.
- **Deployment Target (PLANNED):** Single Ubuntu EC2 instance with `systemd`, Nginx + TLS, and EBS persistent storage (not yet deployed).

## Quick Local Development

```bash
npm ci
npm run dev
```

Run checks:
```bash
npm run lint
npm test
npm run build
```

## Documentation

- **[Documentation Index](docs/README.md)** — Architecture, deployment, release engineering, and testing guides.
- **[Deployment Runbook](docs/deployment.md)** — Phase 1 EC2 target, release scripts, and backup/restore.
- **[Manual E2E Test Guide](docs/e2e-test-guide.md)** — Browser preview and QA walkthrough.
- **[Changelog](CHANGELOG.md)** — Version history and local freeze traceability.

## Project Status

- **Frozen Local Baseline:** `v0.1.0-local-accepted` (`feature/antigravity-release-engineering`)
- **EC2 / EBS Deployment:** `PLANNED` (not yet verified on a live EC2 host)
