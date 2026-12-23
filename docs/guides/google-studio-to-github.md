# Guide Opérationnel — Google AI Studio → GitHub (MAGNIFIQUE DESIGN)

Baseline vérifiée : tag annoté **`v0.1.0`** (`9dc40c1`), commit déploiement **`28231fd`**.  
Statut : **guide exécutable** (sans secret en clair).

---

## 1. Périmètre exact : ce qui entre vs ce qui n’entre JAMAIS dans Git

### Autorisé et attendu dans Git `[INSPECTÉ]`
- Code source applicatif : `src/`, `server/`, `server.ts`, `tests/`, `scripts/`, `public/` (`40` fichiers `.webp`).
- Configuration & build : `package.json`, `bun.lock`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `index.html`, `metadata.json`, `firebase-blueprint.json`, `firestore.rules`.
- Documentation, ADRs & gouvernance : `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `LICENSE`, `BACKLOG.md`, `audit.json`, `docs/`, `templates/`, `.github/`.
- Modèles sans valeur sensible : `.env.example`, `.env.production.example`.
- Archives historiques des patchs pré-Git : `docs/archive/patches/gap-{1..4}-*.patch`.

### Strictement interdit dans Git `[INSPECTÉ]` (couvert par `.gitignore`)
- Secrets & identifiants : `.env`, `.env.local`, `.env.production`, clés privées (`*.pem`, `*.key`), comptes de service JSON (`*serviceAccount*.json`), `GEMINI_API_KEY`, `ADMIN_PASSCODE`, `ADMIN_SESSION_SECRET`, tokens AWS/GitHub.
- Données & artefacts locaux de Google AI Studio / runtime : `.aistudio/` *(artefacts de session internes)*, `.data/` *(store JSON local `magnifique_store.json`)*, `.tmp-shots/`, `dist/`, `node_modules/`, `coverage/`, `server.js`, `*.log`, `*.tsbuildinfo`.
- **Exception connue & documentée `[INSPECTÉ]`** : `firebase-applet-config.json:4` contient la clé Web **cliente** Firebase (`AIza...`), qui est un identifiant public côté navigateur protégé par `firestore.rules` et *Authorized Domains* (voir `SECURITY.md`).

---

## 2. Préparation locale avant commit ou export

1. **Vérifier les fichiers de contrôle** (`git` & hygiène) :
   ```bash
   ls -la .gitignore .editorconfig .gitattributes .env.example
   git status
   ```
   Attendu `[MESURÉ]` sur ce dépôt :
   - `.gitignore` exclut `node_modules/`, `dist/`, `server.js`, `.data/`, `.tmp-shots/`, `.aistudio/`, `.env*` (sauf `!.env.example` et `!.env.production.example`).
   - `.editorconfig` impose UTF-8, `LF`, indentation 2 espaces.
   - `.gitattributes` normalise les fins de ligne et déclare `*.webp`, `*.png`, `bun.lock` en binaire.

2. **Scanner les secrets avant chaque push** :
   ```bash
   grep -rnIE --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=.git --exclude-dir=docs/archive/patches \
     "(AIza[0-9A-Za-z_-]{35}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{36}|AKIA[0-9A-Z]{16}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|admin123456)" .
   ```
   *(État connu `[MESURÉ]` : `0` clé privée/token ; seul le fallback gelé `server/middleware/auth.ts:32` et ses tests `tests/authUnified.test.ts:61,64,105` remontent sur `admin123456` — tracé dans `BACKLOG.md` & `SECURITY.md`.)*

3. **Archiver les patchs historiques sans perte** :
   - Ne jamais laisser des fichiers `.patch` temporaires à la racine : les conserver en lecture seule sous `docs/archive/patches/` avec un `README.md` récapitulatif (`gap-1-code-splitting.patch` → `gap-4-cls-fix.patch`).

4. **Valider les portes qualité avant le freeze** :
   ```bash
   npm run lint                                    # tsc --noEmit (0 erreur)
   npm test                                        # Vitest (12/12 fichiers, 49/49 tests)
   NODE_ENV=production npx vite build --manifest   # dist/ 4.0M, / préchargé 122.75 KiB gzip
   ```

---

## 3. Règles de freeze (`v0.1.0` et versions suivantes)

1. **Commits atomiques** (Conventional Commits) : séparer hygiène dépôt, code applicatif, gouvernance/docs, et métadonnées d’audit.
   ```bash
   git add <fichiers-du-scope>
   git commit -m "chore(scope): message factuel"
   ```
2. **Mettre à jour les 3 fichiers de vérité avant de tagger** :
   - **`CHANGELOG.md`** : nouvelle section `## [X.Y.Z] — YYYY-MM-DD` (format lu automatiquement par `.github/workflows/release.yml`).
   - **`audit.json`** : JSON valide (`node -e 'JSON.parse(require("fs").readFileSync("audit.json","utf8"))'`), blocs `bundle`, `perf`, `a11y`, `responsive`, `repository`, `deployment`.
   - **`BACKLOG.md`** : consigner explicitement ce qui reste différé (`OBS-01`→`OBS-08` logs/Grafana/Prometheus/Loki/Splunk, 11 clés AR de `docs/i18n-review-ar.md`, confirmation `LICENSE`, DNS/ACM/OIDC).
3. **Créer un tag annoté** (sur un `git status` propre) :
   ```bash
   git tag -a v0.1.0 -m "MAGNIFIQUE DESIGN v0.1.0 — hardened baseline & GitHub standards freeze"
   git tag -l -n2
   ```

---

## 4. Push GitHub & vérification CI

1. **Configurer le remote (une seule fois)** :
   ```bash
   git remote add origin git@github.com:<ORG>/<REPO>.git
   git remote -v
   ```
2. **Pousser la branche et les tags** :
   ```bash
   git push -u origin main
   git push origin --tags
   ```
3. **Contrôler les workflows déclenchés automatiquement** :
   - **`.github/workflows/ci.yml`** (sur `push` / `pull_request` vers `main`) : `npm run lint`, `npm test`, `vite build --manifest`, contrôle d’absence de `dxf-parser` et `firebase-admin` dans `dist/assets/*.js`, upload de `vite-manifest`.
   - **`.github/workflows/release.yml`** (sur tag `v*.*.*`) : extrait la section correspondante de `CHANGELOG.md` et crée la GitHub Release.
4. **Actions propriétaire post-push** :
   - Confirmer la licence finale dans `LICENSE` (actuellement *pending owner confirmation*).
   - Remplacer les handles `@magnifique-design/*` dans `.github/CODEOWNERS`.
   - Activer la protection de branche `main` (PR requise + check CI vert).

---

## 5. Références associées
- [`docs/guides/github-to-aws.md`](./github-to-aws.md) — étape suivante (déploiement AWS).
- [`docs/architecture.md`](../architecture.md) — frontières `src/`, `server/`, `src/shared/`.
- [`docs/i18n-review-ar.md`](../i18n-review-ar.md) — 11 clés arabes en attente.
- [`docs/observability-gaps.md`](../observability-gaps.md) — manques observabilité hors `v0.1.0`.
