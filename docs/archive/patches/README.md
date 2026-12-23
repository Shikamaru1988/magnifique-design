# Archived Hardening Patches (Gaps 1–4)

Historical unified diffs preserved verbatim from the pre-Git hardening pass before `git init` and tag `v0.1.0`:
- `gap-1-code-splitting.patch` — lazy-loaded `MATERIALS_SEED` / `PARTNERS_SEED` in `src/App.tsx`.
- `gap-2-legacy-jpegs.patch` — deleted 15 unused `/src/assets/images/*.jpg` files and removed `copy-unbundled-src-assets` from `vite.config.ts`.
- `gap-3-fr-editorial.patch` — 8 French editorial fixes + EOF trim in `src/shared/i18n/fr.ts` (`ar.ts` untouched).
- `gap-4-cls-fix.patch` — added `min-h-[85vh]` to `RouteLoadingFallback` in `src/App.tsx`.

Now superseded by Git history starting at tag `v0.1.0`. Kept read-only for traceability.
