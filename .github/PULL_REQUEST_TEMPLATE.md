## Intent
<!-- What changed and why? Keep to 2–3 calm, factual sentences. -->

## Scope & Frozen Boundaries
- [ ] No new runtime dependency (or justified with `/` preloaded gzip delta)
- [ ] No unintended change to `/admin` behavior or `/portal` auth rules
- [ ] No brand, API, or route rename
- [ ] If `src/shared/i18n/fr.ts` changed, `ar.ts` was not silently altered and keys are logged in `docs/i18n-review-ar.md`

## Proof (required — attach raw outputs)
- `npm run lint` (`tsc --noEmit`):
- `npm test` (`vitest run`):
- `npm run build` (note any chunk impact if JS changed):

## Out-of-scope findings
<!-- Log unrelated issues in BACKLOG.md rather than mixing them into this PR. -->
