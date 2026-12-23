# Checklist de Mise en Production — MAGNIFIQUE DESIGN

Checklist opérationnelle et matrice **Go / No-Go** avant bascule en production sur **AWS (EC2 + ECR + SSM + S3 privé + DynamoDB + CloudFront)**.

Documents liés :
- [`docs/AWS_MVP_MIGRATION_GUIDE.md`](../deployment-studies/undated-aws-mvp-migration-guide.md) — Architecture, schéma DynamoDB single-table & runbook de migration
- [`docs/ROADMAP_BUILD_RUN.md`](../roadmaps/undated-roadmap-build-run.md) — Trajectoire POC → MVP → Production
- [`docs/AUDIT_CHIRURGICAL_LATEST.md`](../audits/undated-audit-chirurgical-latest.md) — Audit chirurgical initial
- [`../../../docker-compose.yml`](../../../docker-compose.yml) & `.env.production.example` *(historical reference; not present in current repository)*

---

## 1. Matrice Go / No-Go

| Domaine | Statut actuel | État vérifié dans le dépôt | Action requise avant Go-Live |
|---|---|---|---|
| **Code & Build** | **GO** | `tsc --noEmit` (0 erreur), `vite build` OK, `vitest run` **10/10 fichiers (41/41 tests)** verts. | Exécuter la même validation sur la branche taguée de release. |
| **Auth / RBAC** | **GO (config requise)** | `BOOTSTRAP_ADMIN_EMAIL` codé en dur supprimé de `server/middleware/auth.ts` ; chargement fail-closed via `ADMIN_BOOTSTRAP_EMAILS`. Routes `/api/v1/admin/documents*` restreintes à `OWNER`/`ADMIN`/`PM` + audit `DOWNLOAD_DOCUMENT`. | Renseigner `ADMIN_BOOTSTRAP_EMAILS` dans AWS Secrets Manager / `.env.production` ; prévoir à terme le provisionnement staff depuis DB/DynamoDB. |
| **Marque & Coordonnées** | **NO-GO (légal)** | Marque **`MAGNIFIQUE DESIGN`** unifiée ; direction **`AHMAD LAMCHACH`**, tél **`0661414590`**, secondaire/WhatsApp **`0691434849`** avec normalisation E.164 (`toMoroccanE164`). | Vérifier et remplacer **`ICE`**, **`RC`** et l'adresse **`email`** marqués `TODO / À CONFIRMER` dans `src/shared/catalogData.ts` (ou via `/admin`). |
| **Certificats ISO** | **GO** | `companyCertificates` vaut `[]` par défaut (`src/shared/catalogData.ts`). Aucune certification ISO entreprise affichée à tort ; bandeau d'avertissement FR/AR affiché sur `/materiaux`. | Laisser vide tant que les certificats officiels ne sont pas vérifiés. |
| **Infra AWS (EC2/S3/DDB)** | **NO-GO (externe)** | Adaptateurs `AwsDynamoStore` et `S3ObjectStorageAdapter` prêts ; alias `S3_DOCUMENTS_BUCKET`/`S3_PRIVATE_BUCKET` et `PUBLIC_BASE_URL`/`APP_URL` alignés. | Installer les 4 packages AWS SDK dans l'image Docker de prod et provisionner S3/DynamoDB/EC2/OIDC (voir §3). |
| **SEO / Médias / Perf** | **CONDITIONAL GO** | Injection SEO OK sur `/expertises/:slug` (JSON-LD `Service` + `HomeAndConstructionBusiness`) et `/portal` (`noindex, nofollow`, exclu de `sitemap.xml` et bloqué dans `robots.txt`). | Générer `public/brand/og-card.png` (1200×630) et mettre `dist/index.html` en cache mémoire en prod (`server.ts`). |
| **Dépendances** | **CONDITIONAL GO** | `bun audit` signale 2 avis transitifs sur `@grpc/grpc-js` (`1.9.16`, `1.14.7`) via `firebase` / `firebase-admin`. | Suivre le plan de remédiation (§4) avant exposition large. |

**Verdict global actuel : NO-GO pour ouverture publique** (prêt pour **staging / recette interne**). La bascule en **GO** nécessite la clôture des **éléments manuels §2 et §3** (`ICE`/`RC`/email vérifiés + provisionnement AWS & SDKs).

---

## 2. Éléments Manuels Client / Juridiques Attendus

- [ ] **ICE officiel** (remplacer `002847193000048` marqué `TODO / À CONFIRMER` dans `src/shared/catalogData.ts` ou via `/admin` → Paramètres).
- [ ] **RC officiel** (remplacer `RC Oujda 38412` marqué `TODO / À CONFIRMER`).
- [ ] **Boîte email & domaine confirmés** (`contact@magnifiquedesign.ma` — vérifier DNS MX, SPF/DKIM et boîte de réception active).
- [ ] **Photos chantier avant/après authentiques** (remplacer les visuels de démonstration dans `/realisations`).
- [ ] **Certificats ISO vérifiés de l'entreprise** (facultatif : à saisir dans `/admin` → `companyCertificates` uniquement après vérification des attestations en cours de validité).
- [ ] **Carte OpenGraph PNG** : exporter `public/brand/og-card.png` en `1200×630 px` (en complément/remplacement de `og-card.svg`) et mettre à jour `index.html` + `server/seo.ts`.
- [ ] **Provisionnement staff post-bootstrap** : documenter et planifier la gestion des comptes `OWNER`/`ADMIN`/`PM`/`SALES`/`VIEWER` depuis une source persistée (table DynamoDB `STAFF#<email>` ou claims Firebase Admin) afin de ne plus dépendre d'un redémarrage pour ajouter un collaborateur.

---

## 3. Checklist Provisionnement AWS & Image Production

### 3.1 Installation des packages AWS SDK (image Docker de production)
Les SDK AWS sont chargés dynamiquement (`import(/* @vite-ignore */ ...)`) afin de garder le build local léger. **Dans le `Dockerfile` de production**, installer explicitement :

```bash
npm install --no-save \
  @aws-sdk/client-s3 \
  @aws-sdk/s3-request-presigner \
  @aws-sdk/client-dynamodb \
  @aws-sdk/lib-dynamodb
```
*(Ou les ajouter aux `dependencies` de `package.json` sur la branche de déploiement AWS pour qu'ils soient figés dans le lockfile et audités en CI.)*

### 3.2 Alignement des variables d'environnement (`.env.production.example`)
| Variable | Requis | Notes d'alignement code |
|---|---|---|
| `NODE_ENV=production` | Oui | Sert `dist/` et active le durcissement prod. |
| `PORT=3000` | Oui | Aligné avec `docker-compose.yml` et healthcheck `/api/v1/health`. |
| `STORAGE_DRIVER=dynamodb` | Oui (AWS) | Bascule `server/store.ts` sur `AwsDynamoStore`. |
| `DOCUMENT_STORAGE_DRIVER=s3` | Oui (AWS) | Bascule `server/services/objectStorage.ts` sur S3 privé. |
| `AWS_REGION` | Oui (AWS) | Ex. `eu-west-3` (sans clés statiques : rôle IAM EC2). |
| `DYNAMODB_TABLE_NAME=magnifique_designe_prod` | Oui (AWS) | Table single-table `PAY_PER_REQUEST` + PITR. |
| `S3_DOCUMENTS_BUCKET` | Oui (AWS) | Lu en priorité (`S3_PRIVATE_BUCKET` supporté en repli). |
| `S3_EXPORTS_BUCKET` | Recommandé | Bucket privé dédié aux exports/archives PDF. |
| `S3_PRESIGN_TTL_SECONDS=120` | Recommandé | Borné côté serveur entre `60` et `300` secondes. |
| `PUBLIC_BASE_URL` | Oui (prod) | Lu en priorité (`APP_URL` supporté en repli) pour canonical/sitemap/robots. |
| `ADMIN_BOOTSTRAP_EMAILS` | Oui (prod) | Liste séparée par virgules d'emails vérifiés `OWNER` (vide = fail-closed). |
| `GEMINI_API_KEY` | Oui (`/audit`) | Côté serveur uniquement (jamais `VITE_*`). |
| `FIREBASE_PROJECT_ID` | Oui | Vérification des tokens Firebase Auth. |
| `MD_LOCALE_DEFAULT=fr` | Optionnel | Langue par défaut (`fr` ou `ar`). |

### 3.3 Ressources AWS à activer
- [ ] **S3 (2 buckets privés : documents + exports)** :
  - `Block Public Access` = ON (les 4 cases cochées).
  - Chiffrement par défaut : `SSE-AES256` ou `SSE-KMS`.
  - Versioning activé sur le bucket documents ; règle lifecycle d'expiration des multiparts incomplets (7 j) et rétention exports (30–90 j).
  - Policy IAM EC2 limitée à `s3:HeadObject`, `s3:PutObject`, `s3:GetObject` sur `arn:aws:s3:::<bucket>/private/documents/*`.
- [ ] **DynamoDB (`magnifique_designe_prod`)** :
  - Mode `PAY_PER_REQUEST`, **PITR** activé, chiffrement `SSE-KMS` (ou managé AWS).
  - `PK`/`SK` (`String`), `GSI1` (`GSI1PK`/`GSI1SK`), `GSI2` optionnel, TTL `ttlEpoch` (brouillons uniquement).
- [ ] **EC2 + SSM + IMDSv2** :
  - **IMDSv2 obligatoire** (`HttpTokens: required`, `HttpPutResponseHopLimit: 1`).
  - Aucun port SSH (22) ouvert : administration et déploiements uniquement via **AWS Systems Manager (SSM)**.
  - Port `3000` exposé uniquement sur `127.0.0.1` derrière reverse proxy/CloudFront/ALB.
- [ ] **Secrets Manager** : stocker `GEMINI_API_KEY`, `ADMIN_BOOTSTRAP_EMAILS` et injecter `.env.production` via script de déploiement sécurisé (permissions `0600`).
- [ ] **GitHub Actions OIDC Role** : trust policy restreinte au dépôt/branche `main` (ou environment `production`), droits minimaux `ecr:PutImage` + `ssm:SendCommand`.
- [ ] **CloudWatch Alarms** :
  - Échec healthcheck `GET /api/v1/health` (2 occurrences consécutives).
  - Taux HTTP `5xx` > 1 % sur 5 min.
  - Événements logs `dynamodb_write_error` ≥ 1, `doc_parse_failed` élevé, throttling DynamoDB.
  - Espace disque EC2 > 80 %, CPU > 85 %.
- [ ] **CloudFront / WAF** : TLS 1.2+, redirection HTTP → HTTPS, cache long sur `/assets/*`, `no-cache` sur `/api/*`, `/admin`, `/portal`, rate-limit WAF sur `POST /api/v1/documents/upload`.

---

## 4. Plan de Suivi des Avis de Dépendances (`@grpc/grpc-js`)

`bun audit` a relevé **2 avis transitifs** dans `@grpc/grpc-js` (`1.9.16`, `1.14.7`) importés par `firebase` / `firebase-admin` :
- **Exposition actuelle** : aucun endpoint gRPC public n'est exposé directement par Express ; risque concentré sur les appels sortants gRPC internes du SDK Firebase.
- **Actions de suivi** :
  1. Vérifier à chaque cycle de release les versions mineures/majeures publiées de `firebase` et `firebase-admin` embarquant un `@grpc/grpc-js` corrigé.
  2. Mettre à jour via `install_applet_package` (ou PR dédiée), ré-exécuter `npm run lint`, `npm test`, `npm run build`, puis relancer `bun audit`.
  3. Documenter l'acceptation temporaire du risque dans le ticket de release tant que l'upstream n'est pas publié.

---

## 5. Procédure de Cutover, Smoke Tests & Rollback

### 5.1 Cutover (via GitHub Actions OIDC → ECR → SSM)
1. Valider `npm run lint`, `npm test` et `npm run build` sur la branche de release.
2. Vérifier le snapshot pré-bascule (`.data/magnifique_store.json` si migration depuis JSON) et confirmer **0 écart** de comptage dans DynamoDB (`quotes`, `projects`, `documents`, `auditLogs`, etc.).
3. Déployer via SSM : `ECR_REGISTRY`, `ECR_REPOSITORY`, `IMAGE_TAG` → `docker compose pull app && docker compose up -d --remove-orphans app`.
4. Conserver `PREVIOUS_IMAGE_TAG` dans les logs de déploiement pour rollback immédiat.

### 5.2 Smoke Tests Post-Cutover (FR & AR/RTL)
- [ ] `GET /api/v1/health` → HTTP `200` avec `"status":"ok"`.
- [ ] `GET /expertises/habillage_exterieur_facade` → `<title>` dédié, `canonical`, JSON-LD `Service`, **sans** `noindex`, présent dans `/sitemap.xml`.
- [ ] `GET /portal` → `<meta name="robots" content="noindex, nofollow" />`, absent de `/sitemap.xml`, `Disallow: /portal` dans `/robots.txt`.
- [ ] `/materiaux` → bandeau de disclaimer normes présent, **aucun** badge ISO entreprise tant que `companyCertificates` est vide.
- [ ] `/configurateur` → calcul HT / TVA 20 % / TTC, coeff main-d'œuvre `0.55`, avenant `amendment` exigeant `parentQuoteRef`, **export PDF A4 + QR code** lisible.
- [ ] `/contact` → affichage `AHMAD LAMCHACH`, `tel:+212661414590`, lien WhatsApp `https://wa.me/212691434849`.
- [ ] `/admin` → refus `403` pour `SALES`/`VIEWER` sur `/api/v1/admin/documents*`, accès `200` + URL présignée courte (`X-Amz-Expires=120`) + entrée `DOWNLOAD_DOCUMENT` pour `OWNER`/`ADMIN`/`PM`.
- [ ] Bascule **AR / RTL** (`dir="rtl"`) sur accueil, `/configurateur`, `/materiaux`, `/portal` sans débordement horizontal.

### 5.3 Rollback (`< 2 min` pour conteneur)
```bash
cd /opt/magnifique-designe
IMAGE_TAG="${PREVIOUS_IMAGE_TAG}" docker compose pull app
IMAGE_TAG="${PREVIOUS_IMAGE_TAG}" docker compose up -d app
curl -fsS http://127.0.0.1:3000/api/v1/health
```
- **Rollback données DynamoDB** : utiliser **PITR** (`RestoreTableToPointInTime`) vers une table neuve, vérifier les comptages, puis basculer `DYNAMODB_TABLE_NAME`.
- **Rollback hôte EC2** : relancer une instance depuis la dernière AMI golden validée et réattacher le rôle IAM / Target Group.
