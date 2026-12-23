# MAGNIFIQUE DESIGN — Brand Identity & SVG System Guidelines

## 1. Exact Brand Naming
- **Official Wordmark**: `MAGNIFIQUE DESIGN` (canonical spelling aligned with `metadata.json`, SEO, and production config).
- **Monogram**: `MD` architectural mark framed by precision elevation corner brackets on a 64×64 square grid.
- **Typography**: Outlined Roman architectural serif (`Cinzel 700`) for `MAGNIFIQUE`, paired with wide-tracked geometric sans (`Plus Jakarta Sans 600`) and terracotta baseline rule for `DESIGN`.

## 2. Graphic Charter Color System
| Token | Light Mode (`:root`) | Dark Mode (`.dark`) | Role |
| :--- | :--- | :--- | :--- |
| `--md-canvas` | `#F8F7F4` | `#0C0E12` | Dominant mineral canvas |
| `--md-surface` | `#FFFFFF` | `#14171F` | Elevated card & navbar surfaces |
| `--md-text` | `#17181C` | `#F2F2F0` | Primary typography & M-stem ink |
| `--md-accent` | `#9C5B25` | `#E09250` | Architectural accent, brackets, D-arch & `DESIGNE` |
| `--md-accent-hover` | `#7E481B` | `#C87B3B` | Interactive accent hover state |
| `--md-border` | `#E5E2DC` | `#232834` | Hairline dividers & framing strokes |
| Monochrome Print | `#000000` on `#FFFFFF` | — | Zero-transparency print lockups & PDFs |

## 3. Logo Asset Variations (`/public/brand/`)
1. `magnifique-designe-horizontal.svg` (`viewBox="0 0 269 56"`) — Primary light-surface navbar & header lockup.
2. `magnifique-designe-dark.svg` (`viewBox="0 0 269 56"`) — Dark-surface horizontal lockup (`#F2F2F0` / `#E09250`).
3. `magnifique-designe-stacked.svg` (`viewBox="0 0 280 180"`) — Emblem lockup for document covers, stamps & social profiles.
4. `magnifique-designe-monogram.svg` (`viewBox="0 0 64 64"`) — Standalone `MD` architectural mark with elevation brackets.
5. `magnifique-designe-monochrome.svg` (`viewBox="0 0 269 56"`) — Solid `#000000` print-safe vector lockup for quotes & invoices.
6. `favicon.svg` (`viewBox="0 0 64 64"`) — Obsidian-backed tile calibrated for 16px, 32px, and 48px browser tabs.
7. `og-card.svg` (`viewBox="0 0 1200 630"`) — Open Graph & Twitter architectural share card.

## 4. Clear Space, Scale & Usage Rules
- **Clear Space (`x`)**: Maintain a minimum clear margin of `0.75rem` (`12px` digital / `4mm` print) around all four sides.
- **Minimum Dimensions**:
  - Monogram (`monogram`): `20px` digital / `8mm` print.
  - Horizontal (`horizontal` / `dark` / `monochrome`): `160px` width digital / `42mm` width print.
  - Stacked (`stacked`): `120px` width digital / `32mm` width print.
- **Do Not**: Distort aspect ratio, apply drop shadows/gradients, alter the `MAGNIFIQUE DESIGN` spelling, or render `horizontal` light ink on dark surfaces.

