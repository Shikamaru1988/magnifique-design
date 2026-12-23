# Security Policy

## Reporting a Vulnerability
Do **not** open a public GitHub issue for security vulnerabilities.
Report suspected vulnerabilities privately to the repository owner (`reda.hamioui@gmail.com`) or via GitHub Private Vulnerability Reporting, with:
- affected route, endpoint, or file path,
- minimal reproduction steps,
- estimated impact.

We aim to acknowledge reports within 48 business hours.

## Known Pre-Production Hardening Items
Tracked in `BACKLOG.md` and `docs/MISE_EN_PROD_CHECKLIST.md`:
- `server/middleware/auth.ts:32`: remove default fallback passcode (`admin123456`) when `NODE_ENV=production` and fail closed if `ADMIN_PASSCODE` / `ADMIN_SESSION_SECRET` are missing.
- Rotate and configure persistent secrets via environment variables only (never commit `.env*` files).
- Note on `firebase-applet-config.json`: contains the Firebase **client** Web API key (public identifier by Firebase design), protected by `firestore.rules` and Authorized Domains — never commit service-account private keys.

## Secret Handling Rules
- Never commit API keys, private keys, service-account JSONs, session secrets, or `.data/magnifique_store.json`.
- Use `.env.example` / `.env.production.example` with empty or placeholder values only.
- Enforce server-side authorization checks and input validation (`src/shared/schemas.ts` / Zod) on all `/api/v1/*` routes.
