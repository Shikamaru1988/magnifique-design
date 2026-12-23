# Guide Opérationnel — GitHub → AWS (MAGNIFIQUE DESIGN)

Décision d’architecture : [`docs/adr/0001-deployment-target.md`](../adr/0001-deployment-target.md)  
Runbook de référence (IAM OIDC, coûts, rollback) : [`docs/deployment.md`](../deployment.md)  
Statut local : workflows & Dockerfiles prêts (`28231fd`) ; build Docker local **`[BLOCKED: docker: not found]`**, YAML strict **`[BLOCKED: PyYAML not installed]`** — à valider au premier run GitHub Actions.

---

## 1. Deux options de déploiement assumées

*(AWS App Runner est explicitement **exclu** pour un nouveau compte sans vérification préalable de disponibilité régionale.)*

### Option A — Démarrage rapide : EC2 + `user-data` (`cloud-init`) + Docker Compose / `systemd`
Adaptée pour valider rapidement l’application à faible coût avant d’ajouter un ALB.

- **Principe** :
  - Instance EC2 Amazon Linux 2023 / Ubuntu 24.04 (`t3.small` minimum recommandé si parsing PDF/DXF actif), port `3000` exposé uniquement derrière Caddy/Nginx TLS (`127.0.0.1:3000:3000`).
  - **Aucun secret dans le dépôt ni dans `user-data`** : le rôle IAM d’instance lit `GEMINI_API_KEY`, `ADMIN_PASSCODE`, `ADMIN_SESSION_SECRET` depuis **AWS SSM Parameter Store / Secrets Manager** et génère `/opt/magnifique/.env.production` (`chmod 600`).
- **Extrait `user-data` (`cloud-init`) type** :
  ```bash
  #!/usr/bin/env bash
  set -euo pipefail
  # 1. Installer docker + docker-compose-plugin + awscli (selon AMI)
  # 2. Récupérer les secrets hors dépôt via IAM Instance Profile
  mkdir -p /opt/magnifique && chmod 700 /opt/magnifique
  aws ssm get-parameters-by-path --path "/magnifique/prod/" --with-decryption \
    --region "${AWS_REGION}" --query "Parameters[].[Name,Value]" --output text \
    | awk -F'\t' '{sub(".*/","",$1); print $1"="$2}' > /opt/magnifique/.env.production
  chmod 600 /opt/magnifique/.env.production
  # 3. Se connecter à ECR et démarrer le service Compose
  docker compose -f /opt/magnifique/docker-compose.yml up -d
  ```
- **Supervision `systemd` (`Restart=always`)** :
  ```ini
  # /etc/systemd/system/magnifique-app.service
  [Unit]
  Description=MAGNIFIQUE DESIGN (Docker Compose)
  Requires=docker.service
  After=docker.service

  [Service]
  WorkingDirectory=/opt/magnifique
  ExecStart=/usr/bin/docker compose up --remove-orphans api
  ExecStop=/usr/bin/docker compose down
  Restart=always
  RestartSec=5

  [Install]
  WantedBy=multi-user.target
  ```
- **Vérification sur l’instance** :
  ```bash
  cloud-init status --wait                 # Attendu: status: done
  journalctl -u cloud-final --no-pager -n 40
  systemctl status magnifique-app --no-pager
  docker compose -f /opt/magnifique/docker-compose.yml ps
  curl -fsS http://127.0.0.1:3000/api/v1/health
  curl -fsS http://127.0.0.1:3000/api/v1/ready
  ```

### Option B — Cible managée recommandée : S3 + CloudFront (SPA) + ECR / ECS Fargate (API) via GitHub OIDC
Zéro clé AWS statique, zéro serveur EC2 à patcher, rollback rapide.

- **SPA (`dist/`)** : bucket **S3 privé** (Block Public Access) + **CloudFront** (OAC, certificat **ACM en `us-east-1`**, fallback SPA `403/404 → /index.html`).
- **API (`server.ts`)** : **ECR** + **ECS Fargate** (`infra/Dockerfile.api`, Node 22 Alpine non-root) derrière **ALB** (ACM dans la région cible, health check **`GET /api/v1/ready`**).
- **Origine unique** : CloudFront route `/api/*` → ALB et `/*` → S3 afin de conserver des cookies `HttpOnly` / `SameSite=Lax` / `Secure` first-party sans CORS complexe.
- **Authentification CI/CD** : GitHub **OIDC** (`permissions: id-token: write`, `aws-actions/configure-aws-credentials@v4` avec `role-to-assume: ${{ vars.AWS_DEPLOY_ROLE_ARN }}`). Trust policy & permissions minimales détaillées dans [`docs/deployment.md`](../deployment.md) §4.

---

## 2. Déclenchement depuis GitHub (Option B — `.github/workflows/deploy-aws.yml`)

- **Déclencheurs** : push d’un tag **`v*.*.*`** ou lancement manuel **`workflow_dispatch`** (choix `staging` / `production`, `image_tag` optionnel).
- **Variables d’environnement GitHub requises** (*Settings → Environments → `production`*, aucune clé AWS) :
  `AWS_REGION`, `AWS_DEPLOY_ROLE_ARN`, `ECR_REPOSITORY`, `ECS_CLUSTER`, `ECS_SERVICE`, `ECS_CONTAINER_NAME` *(défaut `api`)*, `S3_WEB_BUCKET`, `CLOUDFRONT_DISTRIBUTION_ID`, `APP_PUBLIC_URL`.
- **Secrets runtime (stockés dans AWS Secrets Manager / SSM, injectés dans la task definition ECS — jamais dans GitHub vars)** :
  `GEMINI_API_KEY`, `ADMIN_PASSCODE`, `ADMIN_SESSION_SECRET`, `ADMIN_BOOTSTRAP_EMAILS`.
- **Étapes automatisées** :
  1. Validation de la présence des variables GitHub Environment.
  2. Portes qualité : `npm run lint`, `npm test`, `NODE_ENV=production npx vite build --manifest`.
  3. Authentification OIDC + login ECR + build & push `infra/Dockerfile.api` (tag immuable `vX.Y.Z` ou `sha-...`).
  4. Enregistrement d’une nouvelle révision de task definition ECS + `update-service` + `aws ecs wait services-stable`.
  5. `aws s3 sync` avec cache différencié (`immutable` sur `/assets/*`, 30j sur `/images/*`, `no-cache` sur `/index.html`).
  6. Invalidation CloudFront ciblée (`/index.html`, `/manifest.webmanifest`, `/brand/*`).
  7. Smoke checks HTTPS automatiques (`/api/v1/health`, `/api/v1/ready`, `/`).

### Rollback simple & réversible
- **API (ECS Fargate, ~60–90 s)** :
  ```bash
  aws ecs update-service --cluster "$ECS_CLUSTER" --service "$ECS_SERVICE" \
    --task-definition "$PREVIOUS_TASK_DEF_ARN" --force-new-deployment
  aws ecs wait services-stable --cluster "$ECS_CLUSTER" --services "$ECS_SERVICE"
  ```
- **SPA (S3 + CloudFront, ~30–60 s)** : relancer `deploy-aws.yml` via `workflow_dispatch` avec le tag précédent (ou restaurer la version S3 précédente de `index.html` + invalidation `/index.html`).

---

## 3. Smoke check post-déploiement (obligatoire avant annonce)

Remplacer `https://<PROD_DOMAIN>` par l’URL HTTPS finale. Note `[INSPECTÉ]` : les sondes réelles du serveur Express sont **`/api/v1/health`** et **`/api/v1/ready`** (`server/routes/publicRoutes.ts:26,30`) ; `/healthz` existe uniquement sur le conteneur nginx optionnel (`infra/nginx.web.conf:10`).

```bash
# 1. Sondes serveur
curl -fsS "https://<PROD_DOMAIN>/api/v1/health" | grep -q '"status":"ok"'
curl -fsS "https://<PROD_DOMAIN>/api/v1/ready"  | grep -q '"status":"ready"'

# 2. Routes clés (HTTP 200)
for r in "/" "/expertises" "/configurateur" "/contact" "/audit" "/materiaux" "/realisations"; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "https://<PROD_DOMAIN>${r}")
  echo "${r} -> HTTP ${code}"
  test "$code" -eq 200
done

# 3. Assets .webp servis depuis /images/*
curl -fsI "https://<PROD_DOMAIN>/images/hero/hero_finishing_villa.webp" | grep -iE "HTTP/|content-type"
```

**Contrôles manuels de non-régression** :
- Ouvrir `/`, `/expertises`, `/configurateur` (desktop `1440px` + mobile `375px`) : vérification visuelle `.webp`, aucun scroll horizontal, le drawer mobile se referme après navigation.
- Vérifier `/admin` et `/portal` : écrans de connexion affichés sans erreur console, accès API protégé (`401` sans session), aucune modification des règles auth gelées.
- Clore l’audit externe sur URL HTTPS live : commandes Lighthouse / `@axe-core/cli` dans [`docs/deployment.md`](../deployment.md) §7.

---

## 4. Observabilité & manques hors `v0.1.0`

Ne pas surcharger une petite instance EC2 ou une tâche Fargate `0.25 vCPU / 0.5 GB` avec une stack lourde au démarrage.  
Pour le passage de **CloudWatch Logs / Alarmes** (Phase 1) vers **Vector/Loki, Prometheus, Grafana, OpenTelemetry, GlitchTip/Sentry ou Splunk** (Phases 2–3), consulter :
- **[`docs/observability-gaps.md`](../observability-gaps.md)** — inventaire factuel et roadmap `OBS-01` → `OBS-08`.
- **[`docs/adr/0002-deferred-observability-stack.md`](../adr/0002-deferred-observability-stack.md)** — décision de report hors `v0.1.0`.
