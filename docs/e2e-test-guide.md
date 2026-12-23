# MAGNIFIQUE DESIGN — Manual E2E Testing Guide (Local Production Preview)

This guide walks a non-developer tester through verifying the production build locally in Firefox.

---

## 1. Prerequisites
- **Node.js `>=24.12.0`** and **npm** installed.
- **Firefox** (or any modern browser).

## 2. Start Production Preview
From the repository root, run:
```bash
bash scripts/local-production.sh preview
```
The terminal will print:
- `URL: http://127.0.0.1:<PORT>`
- `Admin URL: http://127.0.0.1:<PORT>/admin`
- `Admin Passcode: <ephemeral-passcode>` *(copy this from your terminal; it is generated per run and never committed)*.

## 3. Open Public Application in Firefox
Open `http://127.0.0.1:<PORT>` in Firefox. Verify the homepage renders cleanly with no broken images or console errors.

## 4. Test Public Pages & Navigation
Navigate through the main public routes:
- `/` (Home)
- `/expertises`
- `/realisations`
- `/materiaux`
- `/configurateur`
- `/contact`
- `/portal` (Client Portal)

## 5. Test Forms & Contact Workflows
- On `/contact`, submit a contact inquiry.
- On the newsletter form, subscribe with a test email.
- On `/configurateur`, test lot selection and document upload (`.pdf`).

## 6. Open `/admin` & Log In
1. Open `http://127.0.0.1:<PORT>/admin` in Firefox.
2. Enter the ephemeral `Admin Passcode` printed in your terminal from Step 2.
3. Verify you are logged in and can view:
   - Quotes (`AdminQuotesTab`)
   - Contacts & Newsletter subscribers
   - Catalog / Lots (`AdminCatalogTab`)
   - Materials (`AdminMaterialsTab`)
   - Realizations (`AdminRealizationsTab`)
   - Settings (`AdminSettingsTab`)
4. Test **Logout** and verify `/admin` requires the passcode again.

## 7. Check Preview Status & Persistence
In your terminal:
```bash
bash scripts/local-production.sh status
```
Confirm it displays `RUNNING` and the active `http://127.0.0.1:<PORT>` URL.

## 8. Desktop & Mobile Responsive Testing
In Firefox, open **Responsive Design Mode** (`Ctrl+Shift+M`) and verify layout at desktop (`1280x800`) and mobile (`375x812`) viewports.

## 9. Stop Preview & Clean Up
Stop the preview server:
```bash
bash scripts/local-production.sh stop
```
Remove temporary `/tmp/md-local-prod-*` test directories:
```bash
bash scripts/local-production.sh clean
```
