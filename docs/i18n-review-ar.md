# Arabic Translation Review Queue (`src/shared/i18n/ar.ts`)

Status: **PENDING NATIVE REVIEW** — `src/shared/i18n/ar.ts` was intentionally **not modified** during the French editorial passes.
Dictionary parity verified by `tests/i18n.test.ts`: **`497` FR keys / `497` AR keys** (`0` missing keys either way; `wc -l`: `542` `fr.ts`, `543` `ar.ts`).

Please review these **11 keys** in Arabic to confirm tone, punctuation, and technical clarity match the refined French copy:

## Prior Pass (colon spacing `ex:` / `Ex:` → `ex :` / `Ex :`)
| Key | Current FR Value | Review Focus |
|---|---|---|
| `admin.companyCertificatesPlaceholder` | `Un certificat par ligne (ex : ISO 9001:2015)` | Example formatting & ISO code direction in RTL |
| `admin.visaReviewerPlaceholder` | `Ex : Architecte / MOA / BET` | Role abbreviation clarity in Arabic |
| `admin.reservesZonePlaceholder` | `Ex : Façade Nord R+2` | Zone/floor phrasing (`R+2`) in RTL |

## Gap 3 Pass (typographic apostrophes, unit spacing, orthography, casing)
| Key | Change in FR | Review Focus |
|---|---|---|
| `brand.tagline` | `L'` → `L’` | Ensure Arabic tagline rhythm matches editorial register |
| `footer.newsletterSubmit` | `S'` → `S’` | CTA brevity and tone |
| `home.statsSla` | `24h à 72h` → `24 h à 72 h` | Number + hour unit spacing in RTL |
| `faq.a3` | `Indicatif/Plans/Expert` lowercase; `24h/48h/72h` → `24 h/48 h/72 h` | L1/L2/L3 labels and unit consistency |
| `admin.reparseDoc` | `Ré-analyser` → `Réanalyser` | Single-verb label clarity |
| `contact.sent` | `24h` → `24 h` | Business-hours phrasing consistency |
| `materials.compareTitle` | `côte-à-côte` → `côte à côte` | Comparative terminology |
| `materials.compareSelectHint` | `côte-à-côte` → `côte à côte` | Consistency with `compareTitle` |
