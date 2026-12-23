# Showcase engineering worklog

## Scope and traceability

- Approved parent issue: [#8 — GitHub Portfolio](https://github.com/Shikamaru1988/magnifique-design/issues/8)
- Dedicated branch: `showcase/static-corporate-site`
- Delivery: standalone GitHub Pages showcase in `/showcase/`.
- Existing React, Express, business logic, CI workflow and AWS workflow are
  intentionally unchanged.

## Implementation decisions

- Built with static HTML, CSS and vanilla JavaScript; no npm packages.
- Copied only existing monogram/favicon and optimized WebP assets into
  `showcase/assets/` so Pages does not depend on parent-directory asset paths.
- The original full-wordmark SVG and social-card SVG expose the inconsistent
  spelling “MAGNIFIQUE DESIGNE” in their accessible text. The showcase uses a
  correctly spelled HTML wordmark with the existing monogram and an existing
  hero photograph as its social preview.
- Project routes, client examples, prices, company certifications, guarantees,
  legal IDs and the unverified email are excluded. Existing phone/WhatsApp
  settings are shown with a pre-publication verification note.
- French is the default; the visible Arabic strings are from the existing
  Arabic dictionary and catalog. Arabic mode switches document direction.
- GitHub Pages path assets are relative. The canonical/OG URLs use the
  repository’s expected project-site URL and must be updated for an approved
  custom domain.
- The Pages workflow only watches showcase changes, has no pull-request
  trigger, and only runs its deploy job on `main`. It does not alter AWS
  publication.

## Validation record

- `npm run lint` — passed (`tsc --noEmit`).
- `npm test` — passed (12 test files, 49 tests).
- `NODE_ENV=production npm run build` — passed (Vite production build).
- `node --check showcase/script.js` — passed.
- `git diff --check` — passed.
- Python standard-library HTML/link check — passed: one H1, required semantic
  landmarks, 14 links, 18 images, 15 IDs, and no missing local references.
- HTML metadata/accessibility check — passed: all 18 images provide an explicit
  `alt` attribute, IDs are unique, anchor targets resolve, and language,
  description, canonical and Open Graph title metadata are present.
- Ruby YAML parse of `.github/workflows/deploy-showcase.yml` — passed.
- Browser checks at 320px, 390px, 768px, 1280px and 1920px — no horizontal
  overflow. French/Arabic locale switching and RTL were checked; mobile menu
  keyboard focus and Escape-to-close behavior were checked.
- Browser image/network check — all 18 images loaded; all 21 local page,
  stylesheet, script and asset requests returned HTTP 200. No browser console
  errors or warnings were reported.
- Manual added-file review found no credential/private-key patterns. Dedicated
  local secret-scanning and coordinated validation tools were not available in
  this environment.
- `actionlint`, `yamllint`, `gitleaks` and `trufflehog` were not installed;
  workflow validation was limited to Ruby YAML parsing and source inspection.

Repository lint, tests and production build do not include `/showcase/`.
GitHub Pages publication remains disabled until human approval and its listed
repository/contact prerequisites are met.
