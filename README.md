# MAGNIFIQUE DESIGN — Plateforme B2B/B2C Second Œuvre, Façade & Diagnostic Chantier

Documentation wiki de l'état actuel du dépôt.  
Dernière mise à jour : **2026-12-18** (alignée sur l'audit chirurgical en lecture seule).

---

## Navigation rapide

- [Vue d'ensemble & Architecture](#1-vue-densemble--architecture)
- [Cartographie des parcours & routes](#2-cartographie-des-parcours--routes)
- [Règles métier B2B (Marché Maroc)](#3-règles-métier-b2b-marché-maroc)
- [État de santé connu & écarts assumés](#4-état-de-santé-connu--écarts-assumés)
- [Commandes de développement & vérification](#5-commandes-de-développement--vérification)
- [Documentation associée (`docs/`)](#6-documentation-associée-docs)

---

## 1. Vue d'ensemble & Architecture

**MAGNIFIQUE DESIGN** est une application web full-stack bilingue (**Français / Arabe avec support RTL**) destinée aux promoteurs, architectes, bureaux d'études (BET), maîtres d'ouvrage publics/privés et particuliers au Maroc (ancrage Oujda / Oriental & déploiement national).

- **Frontend** : React 19, Vite 8, Tailwind CSS v4, TypeScript, router client dédié (`src/lib/router.tsx`), thèmes clair/sombre.
- **Backend** : Express 4 (`server.ts`) montant Vite en middleware en développement et servant `dist/` en production, avec injection SEO côté serveur (`server/seo.ts`).
- **Persistance** :
  - **Principale (serveur)** : store JSON local `.data/magnifique_store.json` géré par `ServerDataStore` (`server/store.ts`, types initiaux dans `server/storeTypes.ts`) avec écriture atomique (`tmp` + `renameSync`).
  - **Optionnelle (client)** : helpers Firebase Auth / Firestore (`src/lib/firebase.ts`) et règles de sécurité (`firestore.rules`).
- **i18n & RTL** : dictionnaires strictement paritaires `src/shared/i18n/fr.ts` et `src/shared/i18n/ar.ts` (vérifiés par `tests/i18n.test.ts`), bascule dynamique `lang` / `dir="rtl"` via cookie `md_locale`.
- **Exports documentaires** : génération PDF A4 côté client (`src/lib/pdfExport.ts` avec `jsPDF`) intégrant un **QR code** (`qrcode`) vers le devis ou le portail client.
- **Analyse documentaire IA** : dépôt de pièces DCE (`CPS`, `DQE`, `BPU`, `CCTP`, `PDF`, `DXF`, `DWG`, `XLSX`, `DOCX`, `CSV`, photos) avec extraction vectorielle DXF et analyse serveur via `@google/genai`.

---

## 2. Cartographie des parcours & routes

### 2.1 Parcours & routes frontend (`src/App.tsx`)

| Route | Rôle | Points clés |
|---|---|---|
| `/` | Vitrine principale | Hero, 11 lots, méthode en 4 temps, avant/après, FAQ, CTA |
| `/expertises` | Catalogue des **11 lots** | Filtrage par mode (*Fourniture & Pose* / *Main-d'œuvre seule*), incluant **`habillage_exterieur_facade`** (*Habillage Extérieur & Façade*) |
| `/expertises/:slug` | Fiche détaillée d'un lot | Périmètre technique, unité, paramètres pris en compte, CTA configurateur |
| `/materiaux` | Bibliothèque matériaux & partenaires | Fibrociment, Alucobond® PLUS/A2, Mur-rideau EN 13830, Trespa® HPL ; **comparateur côte-à-côte (2 à 3 systèmes)** ; modale imprimable `MaterialDatasheetModal` (si `datasheetUrl` est vide, affichage *« Fiche constructeur fournie sur demande »*) ; CTA **« Chiffrer ce lot »** → `/configurateur?lot=...` et **« Demander un échantillon / dossier technique »** → `/contact?material=...` |
| `/configurateur` | Devis instantané (4 étapes) | Calcul serveur **HT / TVA 20 % / TTC** en **MAD** (équivalent indicatif **EUR**), coefficient main-d'œuvre seule `0,55`, **durée indicative en semaines**, brouillon sauvegardable, reçu et export PDF A4 + QR code |
| `/audit` | Parcours documentaire IA | Upload multi-fichiers vers `/api/v1/documents/upload`, polling de statut, pré-remplissage hybride du configurateur |
| `/realisations` | Portfolio avant/après | Filtres *Marché Privé* / *Marché Public*, comparateur interactif `BeforeAfterSlider` |
| `/methode`, `/solutions` | Méthodologie & Diagnostic Chantier | Alignement CPS/DQE/BPU/CCTP, niveaux de confiance `L1` / `L2` / `L3` |
| `/contact` | Formulaire de contact | Pré-remplissage automatique du message via `?material=...` |
| `/portal` | Espace client (*Diagnostic Chantier*) | Accès par lien privé (`?ref=&token=`) ou compte Google vérifié ; **suivi en 5 étapes**, **matériaux retenus & statut de visa**, **réserves par zone/lot** (lecture seule + rappel avant PV de réception définitive), journal photo, contrôles qualité, PV PDF |
| `/admin` | Back-office protégé | Firebase Auth Google + vérification serveur RBAC ; onglets : Devis reçus, Diagnostic Chantier (5 étapes, matériaux retenus, visas/échantillons, réserves par zone/lot, réception), Documents & Audits IA, Catalogue & Prix internes, **Matériaux & Fiches** (CRUD), **Partenaires & Fournisseurs** (CRUD), Réalisations, CMS & Paramètres (dont **`companyCertificates`** éditable) et journal d'audit |
| `/legal`, `/privacy` | Pages légales | Identifiants ICE/RC, conformité loi 09-08 |

### 2.2 Les 11 lots modélisés (`src/shared/lotsSeed.ts` & `server/pricingCatalog.ts`)

1. `etancheite`
2. `cloisons`
3. `faux_plafonds`
4. `revetements_sols`
5. `carrelage_faience`
6. `peinture`
7. `menuiserie_bois`
8. `menuiserie_aluminium`
9. `revetements_muraux`
10. `habillage_exterieur_facade` (*Habillage Extérieur & Façade*)
11. `autres` (hors fourchette publique automatique → *« Sur étude technique »*)

### 2.3 Principaux endpoints backend

- **Publics** (`server/routes/publicRoutes.ts`) : `GET /api/v1/health`, `/lots`, `/lots/:slug`, `/realizations`, `/settings/public`, `/materials`, `/materials/:slug`, `/partners`, `POST /quotes/estimate`, `POST /quotes/draft`, `GET /quotes/draft/:token`, `POST /quotes`, `GET /quotes/public/:reference?token=`, `POST /contact`, `POST /newsletter`.
- **Documents IA** (`server/routes/documentRoutes.ts`) : `POST /api/v1/documents/upload`, `GET /documents/batch/:batchId/status`, `GET /documents/:id/status`, `GET /admin/documents`, `POST /admin/documents/:id/parse`, `GET /admin/documents/:id/download`.
- **Portail & Diagnostic Chantier** (`server/routes/diagnosticRoutes.ts`, `diagnosticSiteRoutes.ts`) : `GET /api/v1/portal/public/:reference?token=`, `GET /portal/photos/:photoKey`, `GET /me/projects`, `GET /me/projects/:id`, `GET /admin/projects`, `POST /admin/quotes/:id/convert`, `PATCH /admin/projects/:id`, jalons, logs, checkpoints et `PUT /reception`.
- **Administration** (`server/routes/adminRoutes.ts`) : `GET /api/v1/admin/me`, devis (`GET`/`PATCH`), contacts, catalogue (`lots`/`ouvrages`), réalisations, matériaux, partenaires, paramètres CMS et `audit-log`.

---

## 3. Règles métier B2B (Marché Maroc)

- **Validité de l'offre** : durée configurable (`validityDays`, 30 jours par défaut) + date d'expiration `validUntil` affichée sur le configurateur, le reçu, l'admin et le PDF A4.
- **Devis initial vs Avenant** : `quoteKind` (`initial` | `amendment`) avec `parentQuoteRef` requis à la création d'un avenant.
- **Retenue de garantie indicative** : optionnelle (`0 %`, `5 %`, `7 %`, `10 %`) affichant le montant bloqué jusqu'au PV de réception définitive **sans modifier** le calcul HT / TVA 20 % / TTC, accompagnée de jalons indicatifs de règlement.
- **Marge de chute & exposition climatique** : distinction *surface nette* vs *quantité estimée avec chute* (ex. `+10 %` sur `habillage_exterieur_facade`) et avertissements non bloquants pour exposition `coastal_saline` (littoral/sel) ou `high_uv_thermal` (UV/thermique).
- **Visa matériaux & échantillons** : par matériau retenu (`pending_review`, `sample_requested`, `sample_delivered`, `approved`, `equivalence_proposed`) avec mention explicite interdisant toute substitution silencieuse.
- **Réserves par zone / lot** : liste légère `siteReserves` (`open` / `resolved`) gérée dans `/admin` et consultable dans `/portal`.

---

## 4. État de santé connu & écarts assumés

### 4.1 Vérifications récentes (sur l'état actuel du dépôt — tag `v0.1.0`)

- `npm run lint` (`tsc --noEmit`) : **0 erreur**.
- `NODE_ENV=production npx vite build --manifest` : **réussi** (préchargé `/` : `402 445 B` raw / **`125 693 B` gzip = `122.75 KiB`**, `dist/` `4.0M`).
- `npm test` (`vitest run`) : **12/12 fichiers, 49/49 tests réussis** (parité FR/AR `497/497` incluse).
- `bun audit` : **2 vulnérabilités transitives** via `@grpc/grpc-js` (1 `high`, 1 `low`) — voir l'audit archivé.

### 4.2 Homogénéité de marque & vérifications restantes

- Le nom de marque canonique est unifié sur **`MAGNIFIQUE DESIGN`** (`metadata.json`, `index.html`, `server/seo.ts`, `fr.ts`, `ar.ts`, `catalogData.ts`, `public/manifest.webmanifest`).
- `server/routes/publicRoutes.ts` (`GET /api/v1/health`) → `service: "magnifique-design"`.
- `src/shared/catalogData.ts` → `email: "contact@magnifiquedesign.ma"`, `ice` et `rc` marqués `TODO` (à vérifier avant mise en production).
- Des règles de normalisation défensives `'MAGNIFIQUE DESIGNE' → 'MAGNIFIQUE DESIGN'` subsistent dans `server/stores/domainHelpers.ts` et `src/lib/pdfExport.ts`.

### 4.3 Trois livrables manuels attendus côté client

1. **Logo définitif** (validation finale des déclinaisons vectorielles et export raster `og-card.png` 1200×630).
2. **Photos chantier authentiques avant/après** (remplacement des visuels de démonstration dans les réalisations).
3. **Certificats ISO réels de l'entreprise** (à renseigner via `/admin` → champ **`companyCertificates`** ; laissé vide tant que non vérifié afin de ne fabriquer aucune certification).

---

## 5. Commandes de développement & vérification

```bash
# Démarrage serveur dev (Express + Vite sur port 3000, HMR désactivable via DISABLE_HMR=true)
npm run dev

# Vérification TypeScript stricte
npm run lint

# Build production (client -> dist/)
npm run build

# Démarrage production
npm start

# Suite de tests unitaires et d'intégration (Vitest)
npm test
```

*(Aucune donnée de production `.data/magnifique_store.json` n'est versionnée dans le dépôt.)*

---

## 6. Documentation associée (`docs/` & `templates/`)

- **[`docs/architecture.md`](./docs/architecture.md)** : frontières `src/`, `server/`, `src/shared/`, isolation des chunks et zones gelées.
- **[`docs/i18n-review-ar.md`](./docs/i18n-review-ar.md)** : liste des 11 clés arabes en attente de relecture suite aux retouches FR.
- **[`docs/adr/`](./docs/adr/)** : décisions d'architecture (`0001` structure mono-dépôt, `0002` code-splitting & dépendances serveur).
- **[`docs/archive/patches/`](./docs/archive/patches/)** : archive des patchs historiques Gaps 1–4.
- **[`docs/AUDIT_CHIRURGICAL_LATEST.md`](./docs/AUDIT_CHIRURGICAL_LATEST.md)** : archivage du rapport d'audit chirurgical et du Top 5 des actions correctives ordonnées par ROI avant mise en production.
- **[`docs/ROADMAP_BUILD_RUN.md`](./docs/ROADMAP_BUILD_RUN.md)** : roadmap POC → MVP → Production, runbook Build → Run, exigences d'infrastructure et standards fournisseurs/matériaux B2B Maroc.
- **[`CONTRIBUTING.md`](./CONTRIBUTING.md)** · **[`SECURITY.md`](./SECURITY.md)** · **[`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)** · **[`CHANGELOG.md`](./CHANGELOG.md)** · **[`LICENSE`](./LICENSE)** *(en attente de confirmation propriétaire)*.
