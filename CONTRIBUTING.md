# Contributing to MAGNIFIQUE DESIGN

Thank you for helping maintain the repository with architectural calm and measurable rigor.

## Guiding Principles
1. **No silent redesigns or brand renames**: preserve the warm alabaster palette, `#9C5B25` copper restraint, and `MAGNIFIQUE DESIGN` naming.
2. **Respect frozen boundaries**: do not alter `/admin` functional behavior or `/portal` auth rules unless explicitly scoped.
3. **No unnecessary dependencies**: justify any new runtime package with bundle impact (target `/` preloaded JS `≤ 400 KB` gzip).
4. **Proof before claims**: attach raw build/test/measurement outputs to every PR.

## Local Workflow
```bash
npm install
npm run dev      # Express + Vite dev server on http://localhost:3000
npm run lint     # Strict TypeScript check (tsc --noEmit)
npm test         # Vitest suite (12 files / 49 tests)
npm run build    # Production Vite build (dist/)
```

## Pull Request Checklist
- Use Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `perf:`, `refactor:`, `test:`).
- Keep changes focused (one logical scope per commit/PR).
- Do not modify `src/shared/i18n/ar.ts` automatically after FR edits; add changed keys to `docs/i18n-review-ar.md`.
- Run `npm run lint && npm test && npm run build` before opening a PR.
- Record out-of-scope discoveries in `BACKLOG.md` rather than fixing them silently.

## Documentation & ADRs
For architectural decisions (chunk boundaries, persistence drivers, routing layout), copy `templates/adr-template.md` into `docs/adr/`.
