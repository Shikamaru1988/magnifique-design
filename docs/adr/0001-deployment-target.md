# ADR — AWS Production Deployment Target (S3 + CloudFront & ECR / ECS Fargate)

- **File**: `docs/adr/0001-deployment-target.md` *(coexists with `0001-keep-single-repo-layout.md` from Phase 1)*
- **Status**: Accepted
- **Date**: 2026-12-23
- **Baseline**: Tag `v0.1.0`

## Context
**MAGNIFIQUE DESIGN** pairs a static Vite/React 19 SPA (`dist/`, `4.0M`, `122.75 KiB` gzip preloaded on `/`) with an Express 4.21 API (`server.ts`, `/api/v1/*`). Deployment must be:
- reproducible from GitHub Actions without static AWS access keys (OIDC only),
- reversible with fast rollback,
- compatible with private S3/DynamoDB storage and Secrets Manager/SSM secrets,
- respectful of frozen `/admin` and `/portal` auth boundaries.

## Decision
Deploy via two decoupled, minimal AWS primitives:
1. **Web SPA (`dist/`)**: **Amazon S3** (private bucket, Block Public Access) fronted by **Amazon CloudFront** (Origin Access Control, TLS via **ACM** in `us-east-1`, SPA fallback `403/404 → /index.html`, immutable cache on `/assets/*`, short TTL on `/index.html`).
2. **API (`server.ts`)**: **Amazon ECR** + **Amazon ECS Fargate** (non-root Node 22 container, ALB HTTPS via ACM in target region, target-group health check on `GET /api/v1/ready`, task IAM role, secrets injected from AWS Secrets Manager / SSM Parameter Store).
   - **CloudFront routing behavior**: route `/api/*` to the ALB origin and all other paths to S3, presenting a single HTTPS domain with zero CORS complexity and intact `SameSite=Lax` / `HttpOnly` session cookies.

## Alternatives Considered
- **AWS App Runner**: **NOT selected** for a new AWS account without explicit availability verification, to avoid onboarding/regional restrictions and lock-in.
- **ECS Express Mode**: viable lower-config alternative once available in the chosen region; keeps the same ECR image and OIDC pipeline.
- **EC2 + Docker Compose via SSM** (legacy root `docker-compose.yml`): viable ultra-low-cost MVP fallback, but requires OS patching and manual high-availability wiring.

## Consequences
- Zero static AWS credentials in GitHub: OIDC (`role-to-assume`) with least-privilege IAM policy.
- Independent rollback: revert ECS task definition revision for API; re-sync previous release artifact/S3 version + targeted CloudFront invalidation (`/index.html`) for SPA.
- Ongoing external prerequisites tracked in `BACKLOG.md`: Route 53/DNS records, ACM certificates, AWS IAM OIDC trust policy, and live HTTPS Lighthouse/axe/INP verification.
