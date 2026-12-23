# Deployment Runbook — Phased Architecture

## Phase 1 (Current Target): Single EC2 Monolith
- **Runtime:** Node.js 22 LTS, single Express + React/Vite monolith (`npm start` → `NODE_ENV=production tsx server.ts`).
- **Process Manager:** `systemd` (`magnifique-design.service`) with `ExecStartPre` verifying `/var/lib/magnifique-design/data` exists.
- **Reverse Proxy & TLS:** Nginx on `:80`/`:443` (Let's Encrypt) proxying to `127.0.0.1:3000` (`client_max_body_size 26m;`).
- **Persistence:** Local JSON (`/var/lib/magnifique-design/data/magnifique_store.json`) and local uploads (`/var/lib/magnifique-design/data/uploads/`), symlinked from `<release>/.data` → `/var/lib/magnifique-design/data`.
- **Optional Integrations:** Firebase (client Auth + Firestore sync) and AWS (DynamoDB/S3) are **not required** for Phase 1 local-first startup.
- **Required Production Env Vars (`/etc/magnifique-design/env`):**
  - `NODE_ENV=production`
  - `PORT=3000`
  - `STORAGE_DRIVER=json`
  - `DOCUMENT_STORAGE_DRIVER=local`
  - `ADMIN_SESSION_SECRET` (≥ 32 chars, cryptographically random)
  - `ADMIN_PASSCODE` (≥ 12 chars, non-default)
- **Local Acceptance & Preview:** Run `bash scripts/local-production.sh` (supports `test`, `preview`, `status`, `stop`, `clean`) to validate build, `npm ci --omit=dev`, production startup, auth, persistence, uploads, and restart in an isolated `/tmp/md-local-prod-*` environment.
- **Health & Readiness:**
  - `GET /api/v1/health` — liveness (`200 ok`).
  - `GET /api/v1/ready` — verifies store initialization and `.data` `R_OK | W_OK` (`200 ready` or `503 not_ready`).
- **Build Release Artifact:** `bash scripts/build-release.sh` (requires `Node.js >=24.12.0` and clean Git tree; outputs `release-artifacts/magnifique-design-v<X.Y.Z>.tar.gz`, `.sha256`, and `RELEASE_MANIFEST.json`).
- **Install / Upgrade / Rollback:**
  - **Install / Upgrade:** `bash scripts/install-release.sh <artifact.tar.gz>` (verifies `.sha256`, extracts to `/opt/magnifique-design/releases/`, symlinks `.data` → `/var/lib/magnifique-design/data`, updates `current` symlink). Then `sudo systemctl restart magnifique-design` and verify `/api/v1/ready`.
  - **Rollback:** `bash scripts/rollback-release.sh <release-dir-name>` (repoints `current` symlink without touching `/var/lib/magnifique-design/data`), then `sudo systemctl restart magnifique-design`.
- **Upgrade / Rollback / Backup:**
  - **Upgrade:** Backup `/var/lib/magnifique-design/data` → extract `magnifique-design-v<X.Y.Z>.tar.gz` (verified via `.sha256`) → symlink `.data` → repoint `current` → `systemctl restart magnifique-design` → verify `/api/v1/ready`.
  - **Rollback:** Repoint `current` symlink to previous release → `systemctl restart magnifique-design` (never auto-restores data).
  - **Backup / Restore:** `tar -czf /var/lib/magnifique-design/backups/data-<ts>.tar.gz -C /var/lib/magnifique-design data`; restore requires `systemctl stop magnifique-design` first.

## Phase 2 & Phase 3 (PLANNED)
- **Phase 2:** Evaluate extraction of `.NET` APIs and `Python` processing services only after Phase 1 is stable.
- **Phase 3:** Evaluate `S3` (`DOCUMENT_STORAGE_DRIVER=s3`) and other AWS managed services when justified.

---

# Historical Reference — GitHub → AWS (OIDC)

Architecture decision: **[`docs/adr/0001-deployment-target.md`](./adr/0001-deployment-target.md)**  
Baseline tag: **`v0.1.0`**

## 1. Topology
- **SPA (`dist/`)**: Private Amazon S3 bucket (Block Public Access) + Amazon CloudFront (Origin Access Control, TLS via ACM in `us-east-1`).
- **API (`server.ts`)**: Amazon ECR + Amazon ECS Fargate (non-root Node 22 image `infra/Dockerfile.api`) behind an ALB (ACM cert in target region).
- **Unified origin**: CloudFront routes `/api/*` → ALB and `/*` → S3 (SPA fallback `403/404 → /index.html`). Cookies (`HttpOnly`, `SameSite=Lax`, `Secure`) stay first-party with zero CORS friction.

## 2. Health & Readiness Endpoints
| Endpoint | Purpose | Implementation |
|---|---|---|
| `GET /api/v1/health` | Liveness probe (process up) | `server/routes/publicRoutes.ts:26` → `{ status: 'ok', service: 'magnifique-design', timestamp }` |
| `GET /api/v1/ready` | Readiness probe (store initialized & serves lots) | `server/routes/publicRoutes.ts:30` → `{ status: 'ready' \| 'degraded', lotsCount }` or `503` |
| `GET /healthz` | Standalone nginx SPA container probe (`Dockerfile.web`) | `infra/nginx.web.conf:10` → `200 ok` |

## 3. GitHub Environment Variables (`production` / `staging`)
Configure under **Settings → Environments → `production` → Environment variables** (no AWS static keys!):
- `AWS_REGION` — e.g. `eu-west-3` or `eu-west-1`
- `AWS_DEPLOY_ROLE_ARN` — IAM role ARN assumed via OIDC
- `ECR_REPOSITORY` — e.g. `magnifique-design-api`
- `ECS_CLUSTER` — ECS cluster name
- `ECS_SERVICE` — ECS service name
- `ECS_CONTAINER_NAME` — defaults to `api`
- `S3_WEB_BUCKET` — private SPA bucket name
- `CLOUDFRONT_DISTRIBUTION_ID` — CloudFront distribution ID
- `APP_PUBLIC_URL` — e.g. `https://magnifiquedesign.ma`

**Runtime application secrets (inject into ECS task definition from AWS Secrets Manager / SSM Parameter Store, never in GitHub vars):**
- `GEMINI_API_KEY`
- `ADMIN_PASSCODE` *(required in prod — remove default fallback tracked in `BACKLOG.md`)*
- `ADMIN_SESSION_SECRET` *(persistent HMAC secret)*
- `ADMIN_BOOTSTRAP_EMAILS`

## 4. AWS IAM OIDC Setup (Least Privilege, Zero Static Keys)
1. Create IAM OIDC Identity Provider:
   - Provider URL: `https://token.actions.githubusercontent.com`
   - Audience: `sts.amazonaws.com`
2. Trust policy for `AWS_DEPLOY_ROLE_ARN` (replace `<ACCOUNT_ID>`, `<ORG>`, `<REPO>`):
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::<ACCOUNT_ID>:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": { "token.actions.githubusercontent.com:aud": "sts.amazonaws.com" },
        "StringLike": { "token.actions.githubusercontent.com:sub": "repo:<ORG>/<REPO>:*" }
      }
    }
  ]
}
```
*(Restrict `sub` to `repo:<ORG>/<REPO>:environment:production` for production deployments.)*
3. Minimum permissions policy on the role:
   - **ECR**: `ecr:GetAuthorizationToken`, plus push actions scoped to `arn:aws:ecr:<REGION>:<ACCOUNT_ID>:repository/<ECR_REPOSITORY>`.
   - **ECS**: `ecs:DescribeServices`, `ecs:DescribeTaskDefinition`, `ecs:RegisterTaskDefinition`, `ecs:UpdateService`, `iam:PassRole` (scoped to task execution & task roles only).
   - **S3**: `s3:ListBucket` on the SPA bucket; `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` on `<S3_WEB_BUCKET>/*`.
   - **CloudFront**: `cloudfront:CreateInvalidation` scoped to the single distribution ARN.

## 5. Rollback Procedure
- **API rollback (ECS Fargate, ~60–90 s)**:
  ```bash
  aws ecs update-service --cluster "$ECS_CLUSTER" --service "$ECS_SERVICE" \
    --task-definition "$PREVIOUS_TASK_DEF_ARN" --force-new-deployment
  aws ecs wait services-stable --cluster "$ECS_CLUSTER" --services "$ECS_SERVICE"
  ```
- **SPA rollback (S3 + CloudFront, ~30–60 s)**:
  Re-run `.github/workflows/deploy-aws.yml` via `workflow_dispatch` with the previous release tag, or restore the prior `index.html` version in S3 (enable S3 Versioning!) and invalidate `/index.html`.

## 6. Estimated Monthly Cost Order of Magnitude (MVP Traffic)
*(Indicative planning estimates — verify in AWS Pricing Calculator for your exact region.)*
- **S3 + CloudFront**: `$1–$5/mo` (small `4.0M` build, free tier covers initial traffic)
- **ECR**: `$0.50–$2/mo` (lifecycle policy retaining last 10 images)
- **ECS Fargate (0.25 vCPU / 0.5 GB × 1 task)**: `~$9–$12/mo`
- **ALB**: `~$16–$22/mo` (dominant fixed cost for MVP)
- **Secrets Manager / CloudWatch Logs**: `~$2–$5/mo`
- **Total estimate**: **`~$29–$46/mo`** for a single-task HTTPS MVP (or `~$10/mo` with the legacy single-EC2 Compose fallback if ALB cost is deferred).

## 7. Closing External Verification (Post-Deploy HTTPS)
Once the production URL is live with valid ACM TLS, run and archive outputs in `audit.json`:
```bash
npx lighthouse "https://<PROD_DOMAIN>/" --preset=desktop --output=json --output-path=lh-home.json
npx lighthouse "https://<PROD_DOMAIN>/expertises" --preset=desktop --output=json --output-path=lh-expertises.json
npx lighthouse "https://<PROD_DOMAIN>/configurateur" --preset=desktop --output=json --output-path=lh-configurateur.json
npx @axe-core/cli "https://<PROD_DOMAIN>/"
```
Verify CrUX / field INP after real user traffic begins accruing (28-day rolling window).
