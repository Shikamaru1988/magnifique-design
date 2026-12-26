# AUDIT CHIRURGICAL — ARCHIVAGE (LECTURE SEULE)

- **Date** : 2026-12-18
- **Périmètre** : Dépôt complet MAGNIFIQUE DESIGN (React 19 + Vite + Express + Store JSON + Helpers Firestore + i18n FR/AR + PDF/QR)
- **Statut du code lors de l'audit** : `tsc --noEmit` (0 erreur), `vite build` (OK, warnings `__dirname` et chunks > 500 kB), `vitest run` (7/7 fichiers, 27/27 tests OK), `bun audit` (1 `high`, 1 `low` transitives sur `@grpc/grpc-js`).
- **Note** : Ce document archive la **synthèse exécutive et le Top 5 des actions correctives par ROI avant mise en production**. Le détail exhaustif des preuves ligne par ligne (et l'inspection runtime de `.data/magnifique_store.json`, absent du workspace d'audit) reste à compléter/attacher avec le rapport complet si besoin.

---

## Scorecard synthétique par domaine

| Domaine | Statut | Observation principale |
|---|---|---|
| Architecture, Routes & Build | OK *(warnings mineurs)* | Build et tests verts ; warnings `__dirname` (`vite.config.ts`) et chunks > 500 kB. |
| Sécurité & Validation | Risque moyen | Upload public en RAM, schémas URL permissifs, `bun audit` `high` transitif. |
| Persistance, Concurrence & Intégrité | Risque moyen | JSON corrompu écrasé silencieusement au `persist()`, désync `firestore.rules`. |
| Cohérence Métier | À surveiller | Gap séquentiel devis sur avenant invalide, déduplication lots, `siteReserves` ignorées sur `PUT /reception`. |
| i18n FR/AR (RTL), A11y & Thème | À surveiller | Parité FR/AR OK ; résidus de chaînes FR et couleurs hex en dur. |
| SEO, Export PDF A4 & QR Code | Risque moyen | `og:image` en `.svg`, police PDF `helvetica` non arabe, overflow retenue/avertissement. |
| Résilience, Logs & Exploitation | À surveiller | Timeout Gemini absent, token admin non rafraîchi (1 h), `dist/index.html` non mis en cache. |

---

## Top 5 des actions correctives par ROI avant mise en production

1. **Sécuriser upload & URLs + supprimer le brief public (P0/P1)** : `multer` en `diskStorage` (limite raisonnable, ex. 15–20 Mo) ou auth/captcha sur `/documents/upload`, restreindre `datasheetUrl`/`websiteUrl`/`*ImageUrl` aux schémas `http:`/`https:`, supprimer `public/assets/aistudio/Paste_December_06__2026_-_10_18PM_1832a63f` et mettre à jour `@grpc/grpc-js` (`bun audit` high).
2. **Protéger l'intégrité des données (P0/P1)** : sur erreur JSON dans `ServerDataStore.load()`, sauvegarder le fichier corrompu (`.corrupt-<ts>`) et refuser d'écraser en silence ; aligner `firestore.rules` (`companyCertificates`, champs B2B devis) avec `src/lib/firebase.ts` ; déplacer `store.nextQuoteReference()` après la validation `parentQuoteRef`.
3. **Fiabiliser la session Admin & l'IA (P1)** : utiliser `user.getIdToken()` à la volée (au lieu du snapshot React) dans `AdminPage`, ajouter un `AbortSignal.timeout` (ex. 45–60 s) sur `ai.models.generateContent`, et corriger « 10 lot slugs » → « 11 lot slugs » dans `documentIntelligence.ts`.
4. **Durcir les règles métier & le PDF A4 (P2)** : dédupliquer `selectedLots` dans `pricingEngine.ts`, imposer `parentQuoteRef` sur `PATCH /admin/quotes/:id` en mode `amendment`, bloquer ou avertir sur `PUT /reception` si des `siteReserves` sont `open`, ajouter `siteReserves` + check saut de page dans `pdfExport.ts`, et remplacer `===` par `crypto.timingSafeEqual` dans `getPublicQuoteByReference`.
5. **Finaliser SEO, cache & homogénéité de marque (P2/P3)** : générer un `og-card.png` (1200×630) à la place de `og-card.svg`, cacher `dist/index.html` au démarrage prod, maintenir `MAGNIFIQUE DESIGN` homogène (et confirmer si l'email reste `contact@magnifiquedesign.ma`), puis externaliser les dernières chaînes FR et couleurs hex en dur.

---

## Points marqués NON VÉRIFIÉS dans l'environnement d'audit

- Contenu et taille réelle de `.data/magnifique_store.json` en exploitation (répertoire `.data/` absent du workspace).
- Rendu visuel PDF arabe dans un lecteur externe (dû à la police standard `helvetica` utilisée par `jsPDF`).
- Exécution réelle des écritures Firestore de production et des règles déployées sur le projet distant.
