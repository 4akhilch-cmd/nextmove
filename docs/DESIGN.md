# NextMove design system: "The Sketchbook"

> Every Indian student's career confusion lives in the back pages of a notebook: "IIT? NEET? abroad?" scribbled, crossed out and rewritten. NextMove is the **editor** who takes that page and marks one clear route in red pen.

This document is the single source of truth for the presentation layer. Tokens live in [`src/styles/tokens.css`](../src/styles/tokens.css); self-hosted font faces in [`src/styles/fonts.css`](../src/styles/fonts.css); components and screens in [`src/ui/`](../src/ui/) and [`src/styles/`](../src/styles/).

## 1. Identity

| Layer                           | How it shows up                                                                                                                                                                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Printed layer = the system**  | **Inter Tight** (800/900) headlines, **IBM Plex Mono** labels/evidence/folios, solid black **label-maker tags** (white bold text on ink). Crisp, Swiss, adult.                                                                      |
| **Hand layer = the human**      | **Kalam** (300 for pencil fog, 700 for pen-red and blue-ink margin notes) for annotations only — never for body copy, form answers, or buttons.                                                                                     |
| **Editorial wit, not childish** | Proofreader marks (double strike-through, caret `‸` inserts, `stet`), footnotes (`¹`), folios (`§ 03 — Skill gap · p. 03/07`), hand-circled scores. No stick figures, emoji UI, or cartoon doodles.                                 |
| **Warm notebook paper**         | Cream dot-grid sheet (`24 px × 24 px` dots on `#F3EFE4` in light mode; charcoal drafting paper `#171613` in dark mode), sharp `0 px` paper corners, `2 px` ink borders, flat `8 px` offset shadows, and masking-tape corner strips. |

Deliberately avoided: purple/blue AI gradients, glassmorphism, backdrop blurs, rounded pill cards, neon glows, emoji UI. AI availability is shown by a printed black label-maker badge (`AI: live` / `AI: offline fallback`) and plain provenance chips.

## 2. Colour

All colours are CSS custom properties defined with `light-dark()`, following `prefers-color-scheme` unless `<html data-theme="light" | "dark">` overrides it.

### Core tokens (`src/styles/tokens.css`)

| Token                | Light                    | Dark                            | Use                                                                                  |
| -------------------- | ------------------------ | ------------------------------- | ------------------------------------------------------------------------------------ |
| `--paper`            | `#F3EFE4` cream notebook | `#171613` charcoal drafting pad | Page background with `24 px` dot grid                                                |
| `--paper-sunken`     | `#E9E3D3`                | `#22201B`                       | Wells, proof boxes, done task rows                                                   |
| `--ink`              | `#111111`                | `#F3EFE4`                       | Body text, borders, primary buttons, label-maker tags                                |
| `--on-ink`           | `#FFFFFF`                | `#111111`                       | Text on solid ink buttons and label-maker tags                                       |
| `--graphite`         | `#2E2E2C`                | `#D4CFC0`                       | Pencil handwriting, secondary body text (≥ 11:1)                                     |
| `--muted`            | `#55534C`                | `#B4AFA0`                       | Captions, mono evidence and folios (≥ 6.8:1)                                         |
| `--pen`              | `#D3261C`                | `#FF7B70`                       | **Your route only**: red-pen strokes, hand circles, borders, focus ring (`3 px`)     |
| `--pen-text`         | `#B81D14`                | `#FF8E85`                       | Small pen-red text, errors, caret inserts, proof marks (≥ 5.8:1 light / 7.9:1 dark)  |
| `--blue-ink`         | `#1E3AB8`                | `#91ABFF`                       | Strong fits (`✓ 68% fit`), strong skills (`✓`), secondary underlined links (≥ 7.7:1) |
| `--highlighter`      | `#FFE14A`                | `#5C4D09`                       | Pencil-fog reveal (`mix-blend-mode: multiply` on light paper)                        |
| `--highlighter-soft` | `rgb(255 225 74 / 62%)`  | `rgb(255 225 74 / 14%)`         | Hover/focus highlight wash and current task row in `This week`                       |
| `--tape`             | `rgb(236 222 170 / 78%)` | `rgb(210 194 140 / 34%)`        | Decorative masking-tape corner strips (`aria-hidden`)                                |

Status is never conveyed by colour alone: skill marks pair `✓` / `~` / `✗` and meters with explicit text (`Have`, `Partial`, `Missing`); stream fits pair red circles and blue ticks with `% fit` numbers.

Every text/background pair is verified continuously in both light and dark modes on desktop and `360 px` mobile via `@axe-core/playwright` (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`).

## 3. Typography

All fonts are self-hosted in `public/fonts/` and imported from [`src/styles/fonts.css`](../src/styles/fonts.css) so the CSP keeps `font-src 'self'` with zero external requests.

| Role              | Family            | Weights            | Use                                                                                                                                                               |
| ----------------- | ----------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Display & UI      | **Inter Tight**   | 500, 700, 800, 900 | Headlines (`-0.04em` to `-0.06em` tracking), body copy, buttons, form answers, label-maker tags                                                                   |
| Labels & Evidence | **IBM Plex Mono** | 500, 600           | Folios (`§ 03`), mono evidence lines, dates, counts, footnotes, AI status badge                                                                                   |
| Annotations only  | **Kalam**         | 300, 400, 700      | Pencil fog (300), red-pen proof notes (`‸ your one`, `stet the rest.`), teacher's score (`47/100`), blue-ink fit ticks (`✓ 68% fit`). Never body copy or buttons. |

Numbers use `tabular-nums`; prose measure is capped at `--measure: 66ch`.

## 4. Space, geometry, elevation

- **Spacing (4 px base):** `--space-1` (4 px) through `--space-8` (64 px).
- **Radii:** `0 px` across cards, buttons, inputs, chips, and label-maker tags — crisp cut paper, zero blur/glassmorphism. (`999 px` is reserved only for the tiny status indicator dot.)
- **Elevation:** Flat editorial ink shadows (`--shadow-card: 8px 8px 0 var(--card-shadow-color)`, `--shadow-card-sm: 4px 4px 0`, `--shadow-card-pen: 8px 8px 0 var(--pen)`).
- **Layout:** Content column max `78 rem` (`92 rem` on Landing so the notebook stage breathes); sticky left rail stepper at `>= 64 rem`, horizontal stepper strip below; reflows cleanly to `360 px` mobile with zero horizontal overflow.

## 5. Motion & accessibility (non-negotiable)

- **Hero sequence:** Animated red-pen tick (`Class 10 is done. ✓`), double strike-through on `1,000`, fade-in `‸ your one` and `stet the rest.`, double-stroked red-pen route with 3 self-drawing hand circles, one-shot golden opening light beam (`School → route → taped CTA card glow pulse → gone`), and a gentle intro highlighter sweep across the pencil fog.
- **Hover + focus parity:** Every hover effect — including the notebook fog highlighter, stepper highlights, choice tiles, and links — works identically on keyboard `:focus-visible` (the hero provides keyboard-focusable fog-region lens buttons).
- **Focus rings:** `3 px solid var(--pen)` with `3 px` offset (`forced-colors: active` falls back to `3 px solid CanvasText`).
- **`prefers-reduced-motion: reduce`:** Disables every animation (opening beam, pen drawing, self-drawing circles, highlighter intro sweep, card glow, ticker scroll, tilt transforms, skeleton shimmer) and displays the final drawn state immediately.
- **Decorative graphics:** Background margin scribbles, tape strips, hand circles, and blurred fog groups are `aria-hidden="true"`; the hero SVG exposes `role="img"` with a descriptive `aria-label`.

## 6. Components

| Component         | Module                                           | Sketchbook role & accessibility contract                                                                                                                                          |
| ----------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shell & brand     | `src/ui/shell.ts`                                | Skip link, single `<h1>` (`↗ NextMove`), sticky 2 px border header, AI label-maker badge, theme toggle, footer JSON export/import, polite toast region                            |
| Sketch primitives | `src/ui/components/sketch.ts`                    | Seeded wobbly `renderHandCircle` SVG (`pathLength="100"` stroke-dash draw), `renderTape`, `renderLabelTag`, `renderProofMark` (`<del>` + `<ins>‸ ...</ins>`), `renderFolio`       |
| Taped card        | `src/ui/components/card.ts`                      | `--paper` sheet, 2 px ink border, 8 px ink shadow, optional corner/top tape and gentle tilt                                                                                       |
| Stepper           | `src/ui/components/stepper.ts`                   | `<nav aria-label="Career plan steps">`, solid black label-maker active step with red offset shadow, highlighter hover/focus, `aria-current="step"` / `aria-disabled`              |
| Step section      | `src/ui/components/section.ts`                   | Editorial folio (`§ 03 — Skill gap · p. 03/07`) + focusable `<h2 tabindex="-1">` managed by `focusStepHeading()`                                                                  |
| Buttons & links   | `src/ui/components/button.ts`                    | `>= 44 × 44 px` target; primary = solid ink with red arrow; secondary/ghost = blue-ink underlined link; external links carry `rel="noopener noreferrer"` + "(opens in a new tab)" |
| Form fields       | `src/ui/components/field.ts`                     | Printed mono labels, Inter Tight inputs, pen-red `.field-error` notes linked via `aria-describedby` and `aria-invalid`                                                            |
| Progress / meters | `src/ui/components/progress-ring.ts`, `meter.ts` | `role="progressbar"` with full ARIA values; 3-square skill meter + text chip; 12-month application strip                                                                          |

### Rendering & security rules

- Every view is a pure function `(viewModel) => HTMLElement`, built solely with `document.createElement`, `createElementNS`, and `textContent`. Zero `innerHTML`, zero inline `style` attributes or `.style.*` mutations (strict `style-src 'self'` CSP compliance), and zero inline handlers. `src/ui/dom.ts` rejects `on*`, `style`, and `srcdoc` attributes and strips non-`https:` / non-relative URLs.
- Views never compute scores, dates, rankings, or counts — rules live exclusively in `src/core/` and `src/data/`.

## 7. Screens

| Step             | View                                       | Sketchbook treatment                                                                                                                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 Landing        | `views/landing.ts`, `views/hero-canvas.ts` | Faithfully ported `hero-reference.html`: proof-edited title, margin scribbles, `buildJourneyGraph()`-driven pencil fog with pointer + keyboard-focus highlighter, red-pen route with self-drawing circles, opening light beam, taped CTA card, torn-edge ticker, 3 taped move cards, honesty bar, Class 10 disclosure |
| 1 Profile        | `views/profile.ts`                         | Printed student dossier form sheet, 3 Swiss label-maker stage tabs (`Class 10`, `Intermediate`, `College`), Inter Tight answers, pen-red validation notes, taped GitHub proof card                                                                                                                                    |
| 1b Discover      | `views/discover.ts`                        | Taped landscape sheet, 10-question notebook check, pencil-fog ranked stream cloud (top/chosen stream hand-circled in pen red, strong fits marked with blue-ink `✓`), taped stream cards with trade-offs and official links                                                                                            |
| 2 Skill gap      | `views/skill-gap.ts`                       | **Marked test paper** with double red margin lines: big pen-red circled teacher score (`47/100`, `role="progressbar"`), blue `✓` for strong, `~` for partial, red `✗` + proof-caret fix for missing skills, taped top-3 gap cards                                                                                     |
| 3 Projects       | `views/projects.ts`                        | Three taped index cards; chosen project carries a red hand-circled `In your plan` tag; README checklist uses hand-ticked `[✓]` boxes                                                                                                                                                                                  |
| 4 Opportunities  | `views/opportunities.ts`                   | Gently tilted taped newspaper-clipping cards with source/type label tags, 12-month strip, Google Calendar links, and grounded live clippings stamped `LIVE · Google Search`                                                                                                                                           |
| 5 Profile polish | `views/polish.ts`                          | Three taped editorial proof sheets (GitHub bio, LinkedIn headline, About) with mono char counters, proof chips, and Copy buttons                                                                                                                                                                                      |
| 6 This week      | `views/week.ts`, `views/checkin.ts`        | Ruled planner page with dated rows: yellow highlighter on the current (`Next up`) task, pencil strike-through on completed tasks, secondary blue-ink Calendar/ICS links, and proof-marked Check-in/re-route (`<del>` old plan → `‸` new plan + pen-red editor margin note)                                            |

Preview every screen with Riya's sample data via `npm run dev` at `/src/ui/preview.html` (`?view=all` stacks all screens). `preview.html` is excluded from the production bundle.
