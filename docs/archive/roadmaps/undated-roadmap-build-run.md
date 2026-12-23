# ROADMAP, EXPLOITATION (BUILD → RUN) & STANDARDS B2B MAROC

Document lié depuis [`README.md`](../README.md). Complète l'audit archivé dans [`docs/AUDIT_CHIRURGICAL_LATEST.md`](../audits/undated-audit-chirurgical-latest.md), le guide de migration production [`docs/AWS_MVP_MIGRATION_GUIDE.md`](../deployment-studies/undated-aws-mvp-migration-guide.md) et la checklist de bascule [`docs/MISE_EN_PROD_CHECKLIST.md`](../audits/undated-mise-en-prod-checklist.md).

---

## 1. Trajectoire POC → MVP → Production

### Phase POC *(Atteinte)*
- **Périmètre** : vitrine bilingue FR/AR, 11 lots (dont *Habillage Extérieur & Façade*), moteur de chiffrage HT/TVA 20 %/TTC MAD/EUR + durée indicative, export PDF A4 + QR code, upload/analyse documentaire IA, persistance locale JSON.
- **Critères validés** : parcours de bout en bout testable localement, séparation prix internes / fourchette publique.

### Phase MVP *(Atteinte — pré-production)*
- **Périmètre** :
  - `/materiaux` : bibliothèque, visuels locaux + coupe d'épaisseur dynamique (`ThicknessSectionPreview`), fiches techniques imprimables (`datasheetUrl` optionnel), comparateur 2–3 systèmes, partenaires, CTA pré-remplis vers `/configurateur` et `/contact`.
  - `/portal` & `/admin` : suivi en 5 étapes, matériaux retenus, workflow de visa/échantillon, réserves par zone/lot, CRUD matériaux/partenaires, champ `companyCertificates` (aucun ISO fabriqué si vide).
  - Règles B2B Maroc : `validityDays`/`validUntil`, `initial`/`amendment`, retenue de garantie indicative, chutes & alertes climatiques, coeff main-d'œuvre `0.55`, TVA `20 %`.
  - Abstraction `DataStore` (`STORAGE_DRIVER=json|dynamodb` via `server/store.ts` sans changer `server/routes/*`) et durcissement documentaire S3/local (`DOCUMENT_STORAGE_DRIVER=local|s3`, allowlist stricte, SHA-256, RBAC `OWNER`/`ADMIN`/`PM`, URLs présignées courtes).
- **Gates qualité atteints** : `tsc --noEmit` (0 erreur), `vite build` OK, `vitest` **10/10 fichiers (40/40 tests verts)** dont parité FR/AR stricte (`tests/i18n.test.ts`), sécurité documentaire (`tests/documentSecurity.test.ts`) et swap `DataStore` (`tests/dataStore.test.ts`).

### Phase Production AWS *(Critères Go / No-Go — voir [`docs/AWS_MVP_MIGRATION_GUIDE.md`](../deployment-studies/undated-aws-mvp-migration-guide.md))*
- **Déjà soldé dans le code** :
  - `ADMIN_BOOTSTRAP_EMAILS` remplace le `BOOTSTRAP_ADMIN_EMAIL` codé en dur (`server/middleware/auth.ts`, fail-closed).
  - Marque unifiée **`MAGNIFIQUE DESIGN`**, direction **`AHMAD LAMCHACH`**, téléphones **`0661414590`** / WhatsApp **`0691434849`**.
  - Alias env alignés : `S3_DOCUMENTS_BUCKET` (repli `S3_PRIVATE_BUCKET`) et `PUBLIC_BASE_URL` (repli `APP_URL`).
- **NO-GO manuels restants avant cutover** :
  1. **ICE, RC & email** : remplacer les valeurs d'attente marquées `TODO` dans `src/shared/catalogData.ts` (ou via `/admin`) après vérification officielle.
  2. **S3 & DynamoDB prod** : installer `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb` ; activer **S3 Block Public Access**, **IMDSv2** sur EC2, `PITR` + chiffrement sur `magnifique_designe_prod`.
  3. **Dépendances & sécurité** : suivre la correction des 2 avis transitifs `@grpc/grpc-js` (`bun audit`) via Firebase ; valider le WAF/rate-limit sur `/api/v1/documents/upload` et les quotas `@google/genai`.
- **Améliorations recommandées (P2/P3)** :
  - Remplacer `og-card.svg` par `og-card.png` (1200×630) et mettre `dist/index.html` en cache mémoire au démarrage prod (`server.ts`).
- **Sortie (Go-Live)** :
  - **Tests** : `npm run lint`, `npm run build`, `npm test` verts sur la branche de release + test fumée sur `/configurateur`, `/materiaux`, `/expertises/habillage_exterieur_facade`, `/portal` (`noindex, nofollow`), `/admin`, `/audit` en FR **et** AR/RTL.
  - **Déploiement** : pipeline GitHub Actions OIDC → ECR (`IMAGE_TAG`) → SSM (`docker compose up -d`) + healthcheck `GET /api/v1/health` OK et rollback testé (voir [`docker-compose.yml`](../../../docker-compose.yml) & [`AWS_MVP_MIGRATION_GUIDE.md`](../deployment-studies/undated-aws-mvp-migration-guide.md)).
  - **Données** : migration one-shot JSON → DynamoDB vérifiée à **0 écart** sur les compteurs d'entités.

---

## 2. Runbook Build → Run

### 2.1 Variables d'environnement

| Variable | Obligatoire | Rôle |
|---|---|---|
| `GEMINI_API_KEY` | Pour `/audit` IA | Clé API Gemini côté serveur uniquement (ne jamais préfixer `VITE_`). |
| `APP_URL` | Recommandée en prod | URL publique canonique (`https://...`) utilisée par `server/seo.ts`, `robots.txt`, `sitemap.xml` (évite de se reposer sur l'en-tête `Host`). |
| `PORT` | Optionnelle | Port d'écoute Express (défaut `3000`). |
| `NODE_ENV` | `production` en prod | Bascule sur le service statique `dist/` au lieu du middleware Vite. |
| `DISABLE_HMR` | Dev/iFrame | `true` pour désactiver HMR/file watching dans les environnements managés. |

*(Références : [`.env.example`](../../../.env.example) pour le local, `.env.production.example` *(historical reference; not present in current repository)* et [`AWS_MVP_MIGRATION_GUIDE.md`](../deployment-studies/undated-aws-mvp-migration-guide.md) pour AWS MVP.)*

### 2.2 Séquence de build & démarrage

```bash
npm ci                 # ou bun install selon l'environnement
npm run lint           # tsc --noEmit
npm test               # vitest run
npm run build          # génère dist/
npm start              # NODE_ENV=production tsx server.ts (port 3000)
```

### 2.3 Sauvegarde & restauration de `.data/magnifique_store.json`

- **Emplacement par défaut** : `.data/magnifique_store.json` (plus les pièces jointes dans `.data/uploads/`).
- **Sauvegarde recommandée** : snapshot quotidien hors conteneur (ex. stockage objet privé chiffré) couvrant **à la fois** `.data/magnifique_store.json` et `.data/uploads/` pour préserver les liens `storageKey` et photos de chantier.
- **Avant toute restauration ou migration** :
  1. Arrêter l'instance Express (ou mettre en maintenance) pour éviter une écriture concurrente.
  2. Copier le fichier actuel vers `.data/magnifique_store.json.bak-<YYYYMMDD-HHMM>`.
  3. Remplacer par la sauvegarde validée (`jq .` / `JSON.parse` OK).
  4. Redémarrer et vérifier `GET /api/v1/health`, puis un devis et un projet `/portal`.
- **Risque connu à corriger avant prod** : tant que le correctif P1 de `ServerDataStore.load()` n'est pas appliqué, un JSON corrompu au démarrage provoque un retour silencieux aux valeurs par défaut (risque d'écrasement au prochain `persist()`).

### 2.4 Journaux (logs) & rotation

- Les logs applicatifs sont émis en **JSON structuré** sur `stdout`/`stderr` (ex. `server_started`, `api_error` avec `correlationId`, `gemini_doc_parse`, `doc_parse_failed`).
- En hébergement conteneurisé (Cloud Run / Docker), déléguer la collecte, la rétention et la rotation à l'agent de logs plateforme (éviter les fichiers de logs locaux non rotatifs).
- Sur VM traditionnelle : `logrotate` quotidien (conservation 14–30 jours, compression gzip).

### 2.5 Procédure de rollback

1. Conserver l'image / artefact de build précédent (`dist/` + commit tagué).
2. En cas de régression après déploiement : redéployer l'artefact `N-1`.
3. Si une écriture incompatible a modifié `.data/magnifique_store.json`, restaurer le snapshot pré-déploiement (voir §2.3).
4. Valider via `GET /api/v1/health` et les parcours critiques (`/configurateur`, `/portal`, `/admin`).

---

## 3. Infrastructure & Hébergement

- **Compute / RAM** : minimum recommandé **1 vCPU / 1 Go RAM** (monter à **2 Go+ RAM** tant que l'upload `/documents/upload` reste en `memoryStorage` et que les PDFs sont encodés en `base64` ; réduire après passage en `diskStorage` / streaming).
- **Disque persistant** : `.data/` exige un **volume persistant** si plusieurs redéploiements/redémarrages ont lieu. En environnement stateless mono-conteneur sans volume, les devis/uploads locaux seront perdus à chaque redéploiement — privilégier un stockage durable (volume monté ou migration vers base + bucket).
- **Concurrence** : le store JSON local (`ServerDataStore`) est adapté à **1 instance unique**. Ne pas scaler horizontalement (`maxInstances > 1`) sans remplacer le store JSON par une base partagée transactionnelle (Firestore/SQL) et le rate-limiter mémoire par un store partagé (ex. Redis).
- **Reverse proxy & TLS** : terminer TLS en amont (HTTPS forcé, HSTS déjà émis par Express). Conserver `app.set('trust proxy', 1)` derrière un proxy unique afin que `req.ip` et le rate-limiter reflètent l'IP client réelle.
- **Cache `dist/index.html`** : à mettre en cache en mémoire au démarrage du serveur prod (optimisation listée dans le Top 5 de l'audit). Assets hashés dans `dist/assets/` : `Cache-Control: public, max-age=31536000, immutable`.
- **Option Firestore & règles de sécurité** : si la synchronisation Firestore (`src/lib/firebase.ts`) est activée en production, mettre d'abord à jour et déployer `firestore.rules` pour autoriser `companyCertificates` (`publicSettings`) et les champs B2B des devis (`quotes`).

---

## 4. Exigences Fournisseurs & Matériaux (Marché B2B / Maroc)

### 4.1 Fiches techniques PDF officielles
- Ne publier une `datasheetUrl` dans `/admin` → *Matériaux & Fiches* que lorsqu'il s'agit d'un **document constructeur officiel vérifié** (`https://...` uniquement).
- Tant qu'aucun PDF officiel validé n'est rattaché, laisser `datasheetUrl` vide : l'application affiche alors honnêtement *« Fiche constructeur fournie sur demande »*.
- Les normes affichées sur `/materiaux` concernent les **systèmes fabricants**, jamais des certifications ISO propres à l'entreprise (ces dernières vont exclusivement dans `companyCertificates`).

### 4.2 Normes & classements feu de référence
- **Réaction au feu** : *EN 13501-1* (ex. `A2-s1,d0` pour Alucobond® A2 / fibrociment incombustible ; `B-s1,d0` pour Alucobond® PLUS / gammes HPL FR).
- **Mur-rideau aluminium** : *EN 13830* (alliage 6060, systèmes VEC / capot-serreur).
- **Fibrociment** : *NF EN 494* (plaques sans amiante, classe NT, bardage ventilé avec lame d'air).
- **Stratifé HPL extérieur** : *EN 438-6*.
- **Traitements de surface aluminium (zones côtières / Maroc)** : labels ***QUALICOAT*** (recommander ***QUALICOAT Seaside*** en zone littorale/saline) et ***QUALANOD*** (anodisation).

### 4.3 Politique d'échantillons & visa matériaux
- Toute validation matière passe par le workflow traçable dans `/admin` ↔ `/portal` : `pending_review` → `sample_requested` → `sample_delivered` → `approved` (ou `equivalence_proposed`).
- **Aucune substitution silencieuse** : une équivalence technique proposée requiert un visa écrit **Architecte / MOA / BET** avant approvisionnement ou pose.

### 4.4 Délais indicatifs d'approvisionnement (à confirmer par devis fournisseur)
- **Alucobond® (ACP)** : 2 à 4 semaines (+ usinage cassettes fraisage-pliage).
- **Fibrociment** : 3 à 5 semaines (stock local ou commande usine).
- **Trespa® HPL** : 3 à 6 semaines selon teinte et format.
- **Mur-rideau aluminium** : 6 à 10 semaines (études BET, extrusion, laquage/anodisation & vitrage).

### 4.5 Clauses contractuelles B2B recommandées
- **Validité de l'offre** : 30 jours par défaut (`validityDays` configurable de 7 à 180 jours, mention `validUntil` sur devis et PDF A4).
- **Avenants** : tout changement de périmètre, teinte, épaisseur ou système façade fait l'objet d'un **`amendment`** référençant obligatoirement le devis initial (`parentQuoteRef`).
- **Retenue de garantie** : paramétrable (ex. `5 %`, `7 %`, `10 %` selon contrat / CCAG-T), affichée à titre indicatif comme montant bloqué jusqu'à la signature du **PV de réception définitive** après levée des réserves (`siteReserves`).
- **Exposition climatique & chutes** : confirmer sur visite métrée le taux de chute réel (défaut indicatif `+10 %` en façade ventilée / carrelage) et les exigences anticorrosion / fixation inox A4 sur le littoral marocain (Saïdia, Nador, Casablanca, Tanger, Agadir, etc.).
