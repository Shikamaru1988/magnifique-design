# Guide de Migration AWS (POC → MVP) & Runbook — MAGNIFIQUE DESIGN

Document de référence pour la migration **sans big-bang** de **MAGNIFIQUE DESIGN** vers une architecture de production **AWS (EC2 + ECR + SSM + S3 privé + DynamoDB + CloudFront)** pilotée par **GitHub Actions OIDC**.

Liens croisés :
- [`docs/ROADMAP_BUILD_RUN.md`](../roadmaps/undated-roadmap-build-run.md) — Trajectoire Build → Run & gates Go/No-Go
- [`docs/AUDIT_CHIRURGICAL_LATEST.md`](../audits/undated-audit-chirurgical-latest.md) — Audit chirurgical initial (Top 5 actions ROI)
- [`../../../docker-compose.yml`](../../../docker-compose.yml) — Service conteneur `app` aligné sur `IMAGE_TAG`
- `.env.production.example` *(historical reference; not present in current repository)* — Modèle d'environnement de production (sans secrets)

---

## 1. Invariants Applicatifs & Pré-Requis Non Négociables

Toute phase de migration doit préserver strictement les comportements vérifiés dans le dépôt :

- **Façade `DataStore` inchangée** : les routeurs dans `server/routes/*` consomment `ServerDataStore` (`export type ServerDataStore = DataStore` dans `server/store.ts`), permettant la bascule `STORAGE_DRIVER=json|dynamodb` sans modifier aucun handler de route.
- **Règles métier B2B Maroc** :
  - `quoteKind` (`initial` | `amendment`), `parentQuoteRef` **obligatoire** sur tout avenant (`server/stores/domainHelpers.ts`, `server/routes/publicRoutes.ts`, `server/routes/adminRoutes.ts`) et supprimé si `initial`.
  - `validityDays` (défaut `30`, borné `7..180`) synchronisé avec `validUntil` et `estimate.validityDays`.
  - TVA `20 %`, coefficient main-d'œuvre seule **`0.55`** (`LABOR_ONLY_MULTIPLIER` dans `server/pricingEngine.ts`).
  - Retenue de garantie indicative paramétrable (`0 % / 5 % / 7 % / 10 %`, bornée `0..20 %`).
  - `siteReserves` clonées en profondeur (`structuredClone` dans `normalizeProjectRecord`).
  - Conversion atomique devis → projet (`convertQuoteToProject` via `TransactWriteCommand` en mode DynamoDB).
  - Mises à jour de lots documentaires (`documentJobs`) et statuts de visa matériau (`pending_review`, `sample_requested`, `sample_delivered`, `approved`, `equivalence_proposed`).
  - Journaux d'audit **append-only** (aucun écrasement ni suppression d'entrée d'audit).
- **Qualité, i18n & SEO** :
  - Parité stricte des dictionnaires FR/AR (`tests/i18n.test.ts`) et rendu RTL (`dir="rtl"`).
  - Injection SEO serveur (`server/seo.ts` via `server.ts`) sur `/expertises/:slug` (JSON-LD `HomeAndConstructionBusiness` + `Service`, `canonical`, `hreflang`) et `/portal` (`<meta name="robots" content="noindex, nofollow" />`, exclu de `sitemap.xml` et bloqué dans `robots.txt`).
  - Aucune certification ISO entreprise fabriquée tant que `settings.companyCertificates` est vide (`src/pages/MaterialsPage.tsx`).

### Correctifs appliqués & bloquants manuels restants avant cutover production

- **Déjà appliqués dans le code** :
  - **Auth bootstrap dynamique** : `BOOTSTRAP_ADMIN_EMAIL` codé en dur retiré de `server/middleware/auth.ts` ; remplacé par `ADMIN_BOOTSTRAP_EMAILS` (liste séparée par virgules, fail-closed si vide).
  - **Direction & téléphones mis à jour** (`src/shared/catalogData.ts`) : `founderName: 'AHMAD LAMCHACH'`, `phone: '0661414590'`, `whatsapp: '0691434849'`.
  - **Nom de marque unifié** : `MAGNIFIQUE DESIGN` aligné sur `metadata.json`, `index.html`, `server/seo.ts`, `public/manifest.webmanifest`, i18n FR/AR, PDF et tests (les gardes de normalisation convertissent d'éventuels anciens enregistrements `MAGNIFIQUE DESIGNE` → `MAGNIFIQUE DESIGN`).
  - **Alias env alignés** : `S3_DOCUMENTS_BUCKET` (repli `S3_PRIVATE_BUCKET`) dans `server/services/objectStorage.ts` et `PUBLIC_BASE_URL` (repli `APP_URL`) dans `server.ts`.
- **Bloquants manuels restants (NO-GO avant ouverture au public)** :
  1. **ICE & RC non vérifiés** (`src/shared/catalogData.ts`, marqués `TODO`) : fournir et remplacer les vrais identifiants légaux `ice` et `rc` (ainsi que vérifier la boîte/domaine `contact@magnifiquedesign.ma`) avant mise en ligne publique. *(Ne jamais inventer de vrais ICE/RC.)*
  2. **Packages AWS SDK à installer dans l'image prod** : installer `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@aws-sdk/client-dynamodb` et `@aws-sdk/lib-dynamodb` ; activer **S3 Block Public Access**, **IMDSv2** sur EC2 et `PITR` + chiffrement sur `magnifique_designe_prod`.
  3. **Avis de sécurité `@grpc/grpc-js`** (`bun audit`) : 2 avis transitifs (`1.9.16`, `1.14.7` via `firebase` / `firebase-admin`) à suivre et corriger lors des mises à jour amont Firebase.
  4. **Optimisations P2/P3 recommandées** : générer `public/brand/og-card.png` (1200×630) à la place de `og-card.svg` et mettre `dist/index.html` en cache mémoire au démarrage prod (`server.ts`).

---

## 2. Architecture Cible & Phases de Migration (Zero Big-Bang)

```text
Utilisateurs (FR/AR)
        │ HTTPS (TLS)
        ▼
   CloudFront (WAF optionnel, cache assets hashés /assets/*)
        │ HTTP/HTTPS origine privée / ALB ou SG restreint
        ▼
   EC2 (IMDSv2 requis, rôle IAM moindre privilège, Docker + compose)
     └── App Express + SPA Vite dist/ (:3000, /api/v1/health)
           ├── STORAGE_DRIVER=dynamodb  ──► DynamoDB (magnifique_designe_prod, PITR, SSE)
           ├── DOCUMENT_STORAGE_DRIVER=s3 ► S3 privé (Block Public Access, présignature 120s)
           ├── Firebase Admin Auth      ──► Vérification tokens ID + RBAC serveur
           └── @google/genai (server)   ──► Analyse documentaire (clé serveur + timeouts/quotas)
```

### Phase 0 — Contrats, CI/CD & Fermeture des NO-GO
- Mettre en place l'IAM OIDC GitHub Actions → AWS (aucune clé AWS statique dans GitHub Secrets).
- Clôturer les bloquants NO-GO n°1 (`ADMIN_BOOTSTRAP_EMAILS` / DB) et n°2 (coordonnées/ICE/RC vérifiés).
- Aligner les variables d'environnement entre l'infra et le code (déjà supportées avec repli) :
  - `S3_DOCUMENTS_BUCKET` (repli `S3_PRIVATE_BUCKET`) dans `server/services/objectStorage.ts`.
  - `PUBLIC_BASE_URL` (repli `APP_URL`) dans `server.ts`.
  - `ADMIN_BOOTSTRAP_EMAILS` dans `server/middleware/auth.ts`.
- Vérifier les gates locaux : `npm run lint`, `npm test`, `npm run build`.

### Phase 1 — Buckets S3 Privés & URLs Présignées
- Créer 2 buckets privés chiffrés (région cible, ex. `eu-west-3` ou `eu-west-1`) :
  - Documents entrants (`S3_DOCUMENTS_BUCKET` / `S3_PRIVATE_BUCKET`) : préfixe `private/documents/<2-hex>/<sha256><ext>`, `Block Public Access` = ON (4/4), versioning = ON, règle lifecycle d'expiration des multiparts incomplets (7 jours).
  - Exports générés (`S3_EXPORTS_BUCKET`) : `Block Public Access` = ON, expiration lifecycle optionnelle (30–90 jours) pour exports PDF/archives temporaires.
- Attacher au rôle IAM EC2 uniquement : `s3:HeadObject`, `s3:PutObject`, `s3:GetObject` sur `arn:aws:s3:::<bucket>/private/documents/*` (jamais `s3:*` ni `*` en ressource).
- Passer `DOCUMENT_STORAGE_DRIVER=s3`, installer `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, tester :
  - upload PDF/DXF/DWG/XLSX/DOCX/CSV/PNG/JPG + rejet `.webp`/`.txt`/MIME falsifié,
  - déduplication SHA-256 (`deduplicated: true` au 2ᵉ upload),
  - téléchargement `/api/v1/admin/documents/:id/download` réservé à `OWNER`/`ADMIN`/`PM` retournant une URL présignée (`X-Amz-Expires=120`) + entrée `DOWNLOAD_DOCUMENT` dans l'audit log.

### Phase 2 — DynamoDB Single-Table (`AwsDynamoStore`) & Migration One-Shot
- Provisionner la table `magnifique_designe_prod` (détails §3).
- Installer `@aws-sdk/client-dynamodb` et `@aws-sdk/lib-dynamodb` dans l'image production.
- **Note d'alignement code actuel (`server/stores/dynamoClient.ts` & `awsDynamoStore.ts`)** : l'adaptateur actuel supporte déjà la persistance single-table (`Put`, `Update`, `Delete`, `Scan` paginé, `TransactWrite` jusqu'à 100 items, `version` optimiste) avec des clés plates (`SETTINGS/PUBLIC`, `QUOTE#<id>/META`, `PROJECT#<id>/META`, `AUDIT#LOG/<createdAt>#<id>`). L'évolution vers les clés composites multi-SK (`STAGE#02`, `VISA#...`, `RESERVE#...`, `AUDIT#YYYY-MM`) + `GSI1`/`GSI2` + `ttlEpoch` s'effectue sans changer `server/routes/*` en adaptant uniquement `server/stores/dynamoClient.ts` et `server/stores/awsDynamoStore.ts`.
- **Procédure de migration one-shot `.data/magnifique_store.json` → DynamoDB** :
  1. Passer l'instance source en fenêtre de maintenance (aucune écriture concurrente).
  2. Archiver `.data/magnifique_store.json` (et `.data/uploads/` vers S3 privé sous `private/documents/<2-hex>/<sha256><ext>`).
  3. Exécuter un script d'import idempotent (via `ConditionExpression: attribute_not_exists(PK)`) lisant le JSON validé, conservant `quoteKind`, `parentQuoteRef`, `validityDays`, `validUntil`, `siteReserves`, `materialVisas`, `auditLogs`, et initialisant les compteurs atomiques `COUNTER#QUOTE` / `COUNTER#PROJECT` au `max` existant.
  4. **Contrôles de comptage obligatoires** : comparer les totaux JSON vs DynamoDB pour chaque famille (`lots`, `ouvrages`, `materials`, `partners`, `realizations`, `quotes`, `projects`, `documents`, `documentJobs`, `contacts`, `newsletter`, `auditLogs`). Écart toléré = **0**.
  5. Vérifier un échantillon : 1 devis `initial`, 1 avenant `amendment` avec `parentQuoteRef`, 1 projet avec `siteReserves` + `materialVisas`, 1 batch documentaire, et les dernières entrées d'audit.
  6. Basculer `STORAGE_DRIVER=dynamodb` et redémarrer via SSM. Conserver le snapshot JSON chiffré 30 jours en lecture seule pour rollback.

### Phase 3 — Durcissement Auth/RBAC, Quotas `@google/genai` & Dépendances
- Remplacer `BOOTSTRAP_ADMIN_EMAIL` par `ADMIN_BOOTSTRAP_EMAILS` (liste séparée par virgules) et/ou une table/collection staff vérifiée.
- Configurer un **budget & quota API Gemini** côté Google Cloud (`GEMINI_API_KEY` uniquement en env serveur, jamais `VITE_*`), plus timeout/backoff (déjà géré sur `503 UNAVAILABLE`) et rate-limiting/WAF sur `POST /api/v1/documents/upload`.
- Suivre et corriger les 2 avis transitifs `@grpc/grpc-js` (`1.9.16`, `1.14.7`) signalés par `bun audit` via la montée de version `firebase` / `firebase-admin`.
- Valider le RBAC en staging : `SALES`/`VIEWER` → `403` sur `/api/v1/admin/documents*` ; `PM`/`ADMIN`/`OWNER` → `200` audité.

### Phase 4 — EC2 + CloudFront + Cutover & Validation
- Déployer l'image taguée `IMAGE_TAG` via GitHub Actions OIDC → ECR → SSM `docker compose pull && docker compose up -d`.
- Configurer CloudFront devant EC2 (TLS 1.2+, redirection HTTP → HTTPS, cache long `public, max-age=31536000, immutable` pour `/assets/*`, pas de cache sur `/api/*`, `/admin`, `/portal`).
- Activer les alarmes CloudWatch : HTTP 5xx, latence P95, échec healthcheck `/api/v1/health`, `dynamodb_write_error`, throttling DynamoDB, espace disque EC2.
- Exécuter le smoke test post-cutover : `/`, `/expertises/habillage_exterieur_facade`, `/materiaux` (disclaimer normes sans ISO inventés), `/configurateur` (TVA 20 %, coeff `0.55`, avenant), `/portal` (`noindex, nofollow`), `/admin` (RBAC + upload S3 + audit log), en FR **et** AR/RTL.

---

## 3. Schéma Single-Table DynamoDB Cible (MVP)

### Définition de la table
- **Nom de table** : `magnifique_designe_prod` (configurable via `DYNAMODB_TABLE_NAME`)
- **Mode de facturation** : `PAY_PER_REQUEST` (On-Demand)
- **Récupération** : **PITR** (Point-In-Time Recovery) activé
- **Chiffrement au repos** : **SSE-KMS** (clé CMK dédiée recommandée) ou chiffrement managé AWS
- **Clé primaire** :
  - `PK` (`String`, Hash)
  - `SK` (`String`, Range)
- **Index secondaires** :
  - **`GSI1`** : `GSI1PK` (`String`, Hash), `GSI1SK` (`String`, Range) — Projection : `ALL` (listes par type/date/statut, recherche par référence)
  - **`GSI2`** *(optionnel)* : `GSI2PK` (`String`, Hash), `GSI2SK` (`String`, Range) — Projection : `INCLUDE` (filtres statut devis/projet/visa/réserve)
- **TTL** : attribut `ttlEpoch` (`Number`, epoch Unix en secondes) — **réservé exclusivement aux brouillons (`DRAFT#*`) et verrous éphémères** ; **jamais** positionné sur les devis, projets, documents ou journaux d'audit.
- **Verrouillage optimiste (Optimistic Locking)** :
  - Attribut `version` (`Number`, initialisé à `1`)
  - Création : `ConditionExpression: attribute_not_exists(PK)`
  - Mise à jour : `ConditionExpression: #v = :expectedVersion` avec `SET #v = :nextVersion` (`#v = "version"`).

### Correspondance cible vs implémentation actuelle (`server/stores/dynamoClient.ts`)
| Entité | Clé actuelle (`dynamoClient.ts`) | Clé cible MVP (multi-SK + GSI) |
|---|---|---|
| Devis / Avenant | `PK: QUOTE#<id>`, `SK: META` | `PK: QUOTE#<ref>`, `SK: META` + `GSI1`/`GSI2` |
| Étapes projet | Embarquées dans `PROJECT#<id> / META` | `PK: PROJECT#<ref>`, `SK: STAGE#<nn>` |
| Visa matériau | Embarqué dans `PROJECT#<id> / META` | `PK: PROJECT#<ref>`, `SK: VISA#<matCode>` |
| Réserve chantier | Embarquée dans `PROJECT#<id> / META` | `PK: PROJECT#<ref>`, `SK: RESERVE#<resId>` |
| Document / Batch IA | `DOC#<id>/META` + `DOCJOB#<batchId>/META` | `PK: DOC#<docId>`, `SK: BATCH#<batchId>` |
| Audit append-only | `PK: AUDIT#LOG`, `SK: <createdAt>#<id>` | `PK: AUDIT#<YYYY-MM>`, `SK: <iso>#<actor>#<action>` |

### Exemples JSON d'items valides

#### A. Devis / Avenant (`QUOTE#DEV-2026-001` / `META`)
```json
{
  "PK": "QUOTE#DEV-2026-001",
  "SK": "META",
  "GSI1PK": "ENTITY#QUOTE",
  "GSI1SK": "2026-12-21T19:00:00Z#DEV-2026-001",
  "GSI2PK": "QUOTE_STATUS#SUBMITTED",
  "GSI2SK": "AMENDMENT#2026-12-21T19:00:00Z",
  "entityType": "QUOTE",
  "version": 1,
  "reference": "DEV-2026-001",
  "quoteKind": "amendment",
  "parentQuoteRef": "DEV-2026-000",
  "validityDays": 30,
  "validUntil": "2027-01-20T19:00:00.000Z",
  "status": "SUBMITTED",
  "currency": "MAD",
  "supplyMode": "SUPPLY_AND_LABOR",
  "laborOnlyMultiplier": 0.55,
  "tvaRate": 0.2,
  "retentionPercent": 7,
  "totalHt": 185000,
  "totalTva": 37000,
  "totalTtc": 222000,
  "retentionAmountIndicative": 15540,
  "createdAt": "2026-12-21T19:00:00.000Z",
  "updatedAt": "2026-12-21T19:00:00.000Z"
}
```

#### B. Projet — Étape, Visa Matériau & Réserve (`PROJECT#PRJ-001`)
```json
{
  "PK": "PROJECT#PRJ-001",
  "SK": "STAGE#02",
  "GSI1PK": "ENTITY#PROJECT_STAGE",
  "GSI1SK": "PRJ-001#02",
  "entityType": "PROJECT_STAGE",
  "version": 2,
  "projectRef": "PRJ-001",
  "stageNumber": 2,
  "titleFr": "Validation métrés & calepinage façade",
  "titleAr": "المصادقة على القياسات وتوزيع ألواح الواجهة",
  "status": "in_progress",
  "progressPercent": 65,
  "updatedAt": "2026-12-21T19:15:00.000Z"
}
```

```json
{
  "PK": "PROJECT#PRJ-001",
  "SK": "VISA#MAT-ALU-A2",
  "GSI1PK": "ENTITY#MATERIAL_VISA",
  "GSI1SK": "PRJ-001#MAT-ALU-A2",
  "GSI2PK": "VISA_STATUS#sample_delivered",
  "GSI2SK": "2026-12-21T19:20:00.000Z",
  "entityType": "MATERIAL_VISA",
  "version": 3,
  "projectRef": "PRJ-001",
  "materialSlug": "alucobond-a2",
  "materialCode": "MAT-ALU-A2",
  "visaStatus": "sample_delivered",
  "allowedStatuses": [
    "pending_review",
    "sample_requested",
    "sample_delivered",
    "approved",
    "equivalence_proposed"
  ],
  "manufacturerStandardRef": "EN 13501-1 (A2-s1,d0)",
  "notes": "Échantillon 30x30cm remis au BET pour visa écrit.",
  "updatedAt": "2026-12-21T19:20:00.000Z"
}
```

```json
{
  "PK": "PROJECT#PRJ-001",
  "SK": "RESERVE#RES-01",
  "GSI1PK": "ENTITY#SITE_RESERVE",
  "GSI1SK": "PRJ-001#RES-01",
  "GSI2PK": "RESERVE_STATUS#open",
  "GSI2SK": "2026-12-21T19:25:00.000Z",
  "entityType": "SITE_RESERVE",
  "version": 1,
  "projectRef": "PRJ-001",
  "reserveId": "RES-01",
  "zone": "Façade Sud — Niveau R+2",
  "lotId": "habillage_exterieur_facade",
  "description": "Alignement du joint creux à reprendre sur la travée B.",
  "severity": "minor",
  "status": "open",
  "createdAt": "2026-12-21T19:25:00.000Z",
  "updatedAt": "2026-12-21T19:25:00.000Z"
}
```

#### C. Document / Batch d'Analyse IA (`DOC#DOC-001` / `BATCH#BAT-001`)
```json
{
  "PK": "DOC#DOC-001",
  "SK": "BATCH#BAT-001",
  "GSI1PK": "DOC_BATCH#BAT-001",
  "GSI1SK": "DOC-001",
  "GSI2PK": "DOC_PARSE_STATUS#PARSED",
  "GSI2SK": "2026-12-21T19:30:00.000Z",
  "entityType": "DOCUMENT",
  "version": 2,
  "docId": "DOC-001",
  "batchId": "BAT-001",
  "fileName": "dqe_facade_lot11.xlsx",
  "mimeType": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "sizeBytes": 482310,
  "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "deduplicated": false,
  "storageProvider": "s3",
  "s3Key": "private/documents/e3/e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855.xlsx",
  "parseStatus": "PARSED",
  "modelUsed": "gemini-flash-latest",
  "createdAt": "2026-12-21T19:30:00.000Z",
  "updatedAt": "2026-12-21T19:30:12.000Z"
}
```

#### D. Journal d'Audit Append-Only (`AUDIT#2026-12`)
```json
{
  "PK": "AUDIT#2026-12",
  "SK": "2026-12-21T19:40:00Z#USR-ADMIN#QUOTE_CONVERTED",
  "GSI1PK": "AUDIT_ENTITY#DEV-2026-001",
  "GSI1SK": "2026-12-21T19:40:00Z",
  "entityType": "AUDIT_LOG",
  "actorUid": "USR-ADMIN",
  "actorRole": "ADMIN",
  "action": "QUOTE_CONVERTED",
  "entityTypeTarget": "QUOTE",
  "entityId": "DEV-2026-001",
  "summary": "Conversion atomique du devis DEV-2026-001 en projet PRJ-001",
  "createdAt": "2026-12-21T19:40:00Z"
}
```
*(Écriture systématiquement protégée par `ConditionExpression: attribute_not_exists(PK)` — aucune opération `Update` ou `Delete` autorisée sur les items `AUDIT#*`.)*

---

## 4. Alignement GitHub Actions OIDC / ECR / SSM & Rollback

### Flux CI/CD
1. **Validation PR / main** : `npm ci` → `npm run lint` → `npm test` → `npm run build` (et audit dépendances).
2. **Authentification AWS sans secrets** : `aws-actions/configure-aws-credentials` via **IAM OIDC** (trust policy limitée à `repo:<org>/<repo>:ref:refs/heads/main` ou environnement `production`).
3. **Build & Push ECR** :
   - Tag immuable : `IMAGE_TAG="${GITHUB_SHA::12}"` (ou tag semver `v1.0.x`).
   - Scanner d'images ECR activé (`scanOnPush: true`) + politique de lifecycle (conserver les 10–15 dernières images taguées, expirer les untagged sous 7 jours).
4. **Déploiement EC2 via AWS Systems Manager (`ssm:SendCommand`)** — aucun port SSH ouvert :
   ```bash
   set -euo pipefail
   cd /opt/magnifique-designe

   # Login ECR via le rôle IAM EC2 (IMDSv2 requis)
   aws ecr get-login-password --region "${AWS_REGION}" \
     | docker login --username AWS --password-stdin "${ECR_REGISTRY}"

   # Mise à jour de la version d'image
   export ECR_REGISTRY ECR_REPOSITORY IMAGE_TAG
   docker compose pull app
   docker compose up -d --remove-orphans app

   # Vérification santé (max 60s)
   for i in $(seq 1 12); do
     if curl -fsS http://127.0.0.1:3000/api/v1/health | grep -q '"status":"ok"'; then
       echo "HEALTHCHECK_OK IMAGE_TAG=${IMAGE_TAG}"
       exit 0
     fi
     sleep 5
   done
   echo "HEALTHCHECK_FAILED IMAGE_TAG=${IMAGE_TAG}" >&2
   exit 1
   ```
   *(Réponse attendue de `GET /api/v1/health` : `{"status":"ok","service":"magnifique-design","timestamp":"..."}` — `server/routes/publicRoutes.ts:27`.)*

### Runbook de Rollback (Image précédente ou AMI)
1. **Rollback rapide conteneur (`< 2 min`)** : relancer la commande SSM avec le tag précédent sain (`PREVIOUS_IMAGE_TAG`) :
   ```bash
   cd /opt/magnifique-designe
   IMAGE_TAG="${PREVIOUS_IMAGE_TAG}" docker compose pull app
   IMAGE_TAG="${PREVIOUS_IMAGE_TAG}" docker compose up -d app
   curl -fsS http://127.0.0.1:3000/api/v1/health
   ```
2. **Rollback données** :
   - **DynamoDB** : si une migration ou écriture corrompue a eu lieu, utiliser **PITR** (`RestoreTableToPointInTime`) vers une table neuve `magnifique_designe_prod_restore`, valider les comptages, puis basculer `DYNAMODB_TABLE_NAME`.
   - **JSON fallback (`STORAGE_DRIVER=json`)** : restaurer `.data/magnifique_store.json.bak-<ts>` après arrêt du conteneur.
3. **Rollback infrastructure (AMI)** : si le système hôte EC2 ou le runtime Docker est dégradé, lancer une nouvelle instance depuis la dernière **AMI golden** validée avec le même rôle IAM, attacher le Security Group / Target Group, et vérifier `/api/v1/health`.
4. **Nettoyage post-incident** : consigner la cause racine, le `correlationId`, et figer un test de non-régression avant le prochain déploiement.
