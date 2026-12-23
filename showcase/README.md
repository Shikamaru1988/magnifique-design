# MAGNIFIQUE DESIGN — Static Showcase

Standalone, static corporate presentation page for MAGNIFIQUE DESIGN. The
showcase uses only HTML, CSS, vanilla JavaScript and copied visual assets.
It does not use React, Vite, a backend, a database or npm packages.

## Local preview

From the repository root, run:

```sh
python3 -m http.server 8000 --directory showcase
```

Then open <http://localhost:8000/>. Stop the server with `Ctrl+C`.

## GitHub Pages publication

The independent workflow is `.github/workflows/deploy-showcase.yml`. It uploads
only `showcase/`, deploys only from the default branch (`main` at implementation
time), and does not run for pull requests. It is separate from the AWS
deployment workflow.

Before enabling publication:

1. Make the repository public, or confirm that the repository owner’s GitHub
   plan supports Pages for a private repository.
2. In repository **Settings → Pages**, select **GitHub Actions** as the build
   and deployment source.
3. Confirm the default branch is still `main`.
4. Review and verify the displayed telephone and WhatsApp numbers before the
   first public deployment.
5. If using a custom domain, update the canonical, Open Graph URL and image URL
   in `index.html` to that approved HTTPS domain, then configure DNS and TLS.

The repository project-site URL is expected to be
`https://shikamaru1988.github.io/magnifique-design/`. The workflow does not
publish pull-request changes. A push to `main` after approval triggers
publication.

## Content and asset policy

- French and Arabic copy is based on existing repository catalog and
  translations.
- The 11 lots and four material-system cards use optimized WebP assets from the
  existing public asset library. Photos are described as illustrative, not as
  proof of company work.
- The existing full wordmark and social-card SVG contain an inconsistent
  spelling in their accessible text. This page uses the existing monogram with
  a correctly spelled HTML wordmark, and uses an existing hero image for the
  Open Graph preview instead of the inconsistent social-card asset.
- Company-level certifications, customer references, project results, prices,
  guarantees, unverified legal identifiers and unverified email are omitted.
- Phone and WhatsApp values are copied from the existing default public
  settings and should be human-verified before publication.
- The language preference is stored locally in the browser only. The page
  does not load analytics, submit forms, set cookies or call an API.

## Validation

This directory has no package manifest or runtime dependency. Validate its
static markup, links, assets, responsive layout, locale switching and Pages
paths with the checks recorded in `WORKLOG.md` and the repository pull request.
