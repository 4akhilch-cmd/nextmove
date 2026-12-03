# NextMove design system: "The Opening"

> A career is played one considered move at a time. NextMove looks like a well-loved chess opening book: warm paper, board-green ink and one ember highlight that always marks **your next move**.

This document is the single source of truth for the presentation layer. Tokens live in [`src/styles/tokens.css`](../src/styles/tokens.css); components and screens in [`src/ui/`](../src/ui/) and [`src/styles/`](../src/styles/).

## 1. Identity

| Idea                                  | How it shows up                                                                                                                                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Knight move = the next step**       | The logo is an L-shaped path (two squares up, one across) ending in an ember dot. The current step in the stepper gets an ember L-hook that points into the page. Week history zig-zags in small L hops. |
| **The board**                         | A faint 8×8 board grid fades out behind the landing hero. Chips, meters and stepper markers use small-radius squares, like board squares, instead of pills.                                              |
| **Opening-book notation**             | Steps are numbered like moves (`Move 03 / 07`). Evidence strings are set in a monospace "notation" face, so facts read as recorded facts.                                                                |
| **Warm, confident, student-friendly** | Paper cream background, deep board green for actions, a single terracotta ember accent. A soft serif (Fraunces) for headings and big numbers; the system UI sans for everything you read.                |

Deliberately avoided: purple/blue AI gradients, glassmorphism, sparkle icons, neon glows, emoji UI. AI content is marked by a plain status pill and a source chip, not by magic styling.

## 2. Colour

All colours are CSS custom properties defined once with `light-dark()`, so a single token serves both schemes. The scheme follows `prefers-color-scheme` and the header toggle sets `data-theme="light" | "dark"` on `<html>` to override it.

### Palette

| Token                    | Light                 | Dark                  | Use                                               |
| ------------------------ | --------------------- | --------------------- | ------------------------------------------------- |
| `--color-bg`             | `#FAF6EE` paper       | `#111714` night board | Page background                                   |
| `--color-surface`        | `#FFFFFF`             | `#19211D`             | Cards, inputs                                     |
| `--color-sunken`         | `#F1EBDD`             | `#0C110F`             | Wells, tracks, code-ish blocks                    |
| `--color-text`           | `#1A231F` ink         | `#EDF1EA`             | Body text                                         |
| `--color-text-muted`     | `#4D5A53`             | `#A7B4AC`             | Hints, meta                                       |
| `--color-primary`        | `#1D5C46` board green | `#86CFA6`             | Primary buttons, links, ring                      |
| `--color-on-primary`     | `#FFFFFF`             | `#0B1A12`             | Text on primary                                   |
| `--color-primary-tint`   | `#E2EFE7`             | `#1E3A2D`             | Selected states                                   |
| `--color-accent`         | `#B4471B` ember       | `#F2A271`             | The next move: current step, demo CTA, focus ring |
| `--color-on-accent`      | `#FFFFFF`             | `#1F0E04`             | Text on accent                                    |
| `--color-accent-tint`    | `#FBE7DC`             | `#3D2618`             | Accent chips                                      |
| `--color-strong` / tint  | `#22654A` / `#E2EFE7` | `#8BD5AA` / `#1E3A2D` | Skill status "Have"                               |
| `--color-partial` / tint | `#855400` / `#FBEED3` | `#F1C46A` / `#3A2F15` | Skill status "Partial"                            |
| `--color-missing` / tint | `#A3392A` / `#F9E1DB` | `#F59D8B` / `#40211B` | Skill status "Missing", errors                    |
| `--color-border`         | `#DDD5C5`             | `#2E3A34`             | Decorative dividers only                          |
| `--color-border-strong`  | `#857D6C`             | `#74837A`             | Input and control boundaries                      |

Status is never shown by colour alone: every meter has a text label ("Have", "Partial", "Missing") and a different fill length.

### Contrast ratios (WCAG 2.x, computed)

Text pairs need ≥ 4.5:1; control boundaries and the focus ring need ≥ 3:1 (SC 1.4.11).

| Pair                                           | Light   | Dark    |
| ---------------------------------------------- | ------- | ------- |
| text on bg                                     | 14.94:1 | 15.89:1 |
| text on surface                                | 16.10:1 | 14.39:1 |
| text on sunken                                 | 13.55:1 | 16.66:1 |
| muted on bg                                    | 6.71:1  | 8.45:1  |
| muted on surface                               | 7.23:1  | 7.65:1  |
| muted on sunken                                | 6.09:1  | 8.86:1  |
| on-primary on primary                          | 7.86:1  | 9.81:1  |
| on-accent on accent                            | 5.44:1  | 9.07:1  |
| link (primary) on bg                           | 7.29:1  | 9.93:1  |
| link (primary) on surface                      | 7.86:1  | 9.00:1  |
| primary on primary-tint                        | 6.64:1  | 6.77:1  |
| accent on surface                              | 5.44:1  | 7.98:1  |
| accent on bg                                   | 5.05:1  | 8.80:1  |
| accent on accent-tint                          | 4.55:1  | 6.84:1  |
| strong on strong-tint                          | 5.86:1  | 7.18:1  |
| strong on surface                              | 6.93:1  | 9.55:1  |
| partial on partial-tint                        | 5.60:1  | 8.04:1  |
| partial on surface                             | 6.43:1  | 10.06:1 |
| missing on missing-tint                        | 5.30:1  | 6.94:1  |
| missing on surface                             | 6.61:1  | 7.89:1  |
| text on primary-tint                           | 13.60:1 | 10.82:1 |
| text on partial-tint                           | 14.01:1 | 11.50:1 |
| text on missing-tint                           | 12.90:1 | 12.66:1 |
| border-strong on surface (non-text, ≥ 3)       | 4.08:1  | 4.13:1  |
| border-strong on bg (non-text, ≥ 3)            | 3.78:1  | 4.56:1  |
| focus ring (accent) on bg (non-text, ≥ 3)      | 5.05:1  | 8.80:1  |
| focus ring (accent) on surface (non-text, ≥ 3) | 5.44:1  | 7.98:1  |

The calculation script is reproducible: relative luminance per WCAG 2.2, `(L1 + 0.05) / (L2 + 0.05)`.

## 3. Typography

| Role                                | Family                                                                                                                                                            | Notes                                                      |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Display (h1, h2, h3, big numerals)  | **Fraunces** variable, weights 500–700, self-hosted `public/fonts/fraunces-latin-var.woff2` (67 KB, Latin subset, SIL OFL 1.1, licence in `public/fonts/OFL.txt`) | `font-display: swap`; falls back to Georgia / system serif |
| Body, UI                            | System UI stack (`system-ui, "Segoe UI", Roboto, …`)                                                                                                              | Zero download, native rendering on low-end phones          |
| Notation (evidence strings, counts) | `ui-monospace, "Cascadia Mono", "Roboto Mono", Menlo, monospace`                                                                                                  | Used small, for recorded facts                             |

Modular scale: **1.25 (major third)** on a 16 px base. Numbers use `tabular-nums`.

| Token        | Size                                         | Line height | Use                  |
| ------------ | -------------------------------------------- | ----------- | -------------------- |
| `--text-xs`  | 0.8 rem (12.8 px)                            | 1.4         | Chip text, eyebrow   |
| `--text-sm`  | 0.875 rem (14 px)                            | 1.5         | Hints, meta          |
| `--text-md`  | 1 rem (16 px)                                | 1.6         | Body                 |
| `--text-lg`  | 1.25 rem (20 px)                             | 1.45        | Lead paragraphs, h4  |
| `--text-xl`  | 1.563 rem (25 px)                            | 1.25        | h3                   |
| `--text-2xl` | clamp(1.75 rem, 1.4 rem + 1.6 vw, 2.441 rem) | 1.15        | h2 (step titles)     |
| `--text-3xl` | clamp(2.25 rem, 1.6 rem + 3 vw, 3.815 rem)   | 1.05        | Landing display line |

Body text is never below 16 px; line length is capped at `--measure: 68ch`.

## 4. Space, radii, elevation

**Spacing** (4 px base): `--space-1` 4 · `--space-2` 8 · `--space-3` 12 · `--space-4` 16 · `--space-5` 24 · `--space-6` 32 · `--space-7` 48 · `--space-8` 64 px.

**Radii:** `--radius-sm` 6 px (chips, squares, meters) · `--radius-md` 10 px (buttons, inputs) · `--radius-lg` 16 px (cards) · `--radius-round` 999 px (only the AI pill and progress ring).

**Elevation** uses warm, ink-tinted shadows in light mode; dark mode relies on surface steps and borders, because shadows vanish on dark.

| Token        | Light                                                         | Use                |
| ------------ | ------------------------------------------------------------- | ------------------ |
| `--shadow-1` | `0 1px 2px rgb(26 35 31 / 6%), 0 1px 1px rgb(26 35 31 / 4%)`  | Cards at rest      |
| `--shadow-2` | `0 4px 12px rgb(26 35 31 / 8%), 0 2px 4px rgb(26 35 31 / 5%)` | Hover, chosen card |
| `--shadow-3` | `0 12px 32px rgb(26 35 31 / 14%)`                             | Toasts             |

**Layout:** content column max `72rem`; at ≥ 60 rem the stepper becomes a sticky left rail, below that a horizontally scrollable strip. Everything reflows to a single column at 320 px with no horizontal page scroll.

## 5. Motion

| Token             | Value                            | Use                     |
| ----------------- | -------------------------------- | ----------------------- |
| `--duration-fast` | 120 ms                           | Hover, press            |
| `--duration-base` | 200 ms                           | Chip and checkbox state |
| `--duration-slow` | 420 ms                           | Ring and meter fill     |
| `--ease-out`      | `cubic-bezier(0.2, 0.7, 0.2, 1)` | Everything entering     |

Signature motion, the **knight hop**: when a step opens, its section rises 12 px and slides 6 px from the side (an L, not a straight fade). Skeletons shimmer slowly. Under `prefers-reduced-motion: reduce`, every duration collapses to `0.01ms`, transforms are removed and skeletons stop shimmering; nothing conveys meaning through motion alone.

## 6. Components

| Component                | Module                               | Accessibility contract                                                                                               |
| ------------------------ | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Skip link                | `src/ui/shell.ts`                    | First focusable element, jumps to `<main id="main">`                                                                 |
| Stepper                  | `src/ui/components/stepper.ts`       | `<nav aria-label>`, ordered list, `aria-current="step"`, locked steps `aria-disabled`, state in visually hidden text |
| Step section             | `src/ui/components/section.ts`       | `<section aria-labelledby>` with one `<h2 tabindex="-1">`; `focusStepHeading()` moves focus there on navigation      |
| Buttons and links        | `src/ui/components/button.ts`        | ≥ 44 × 44 px, visible `:focus-visible` ember ring, external links say "(opens in a new tab)"                         |
| Chips                    | `src/ui/components/chip.ts`          | Text, never colour alone                                                                                             |
| Cards                    | `src/ui/components/card.ts`          | Real headings inside (`h3`)                                                                                          |
| Form fields              | `src/ui/components/field.ts`         | `<label for>`, hints and errors linked with `aria-describedby`, `aria-invalid`, groups in `fieldset`/`legend`        |
| AI status pill           | `src/ui/components/status-pill.ts`   | `role="status"`: "AI: live" / "AI: offline fallback"                                                                 |
| Progress ring            | `src/ui/components/progress-ring.ts` | `role="progressbar"` with `aria-valuenow/min/max` and `aria-valuetext`; SVG is decorative                            |
| Skill meter, month strip | `src/ui/components/meter.ts`         | Decorative graphics with an adjacent text equivalent                                                                 |
| Skeletons                | `src/ui/components/skeleton.ts`      | Container `aria-busy="true"` with a visually hidden "Loading…" message                                               |
| Empty / error states     | `src/ui/components/states.ts`        | Plain-language message and a way forward (retry, continue without)                                                   |
| Toast                    | `src/ui/components/toast.ts`         | Lives in a `role="status"` polite region; dismiss button                                                             |

### Rendering rules

- Every view is a pure function `(viewModel) => HTMLElement`, built only with `document.createElement` (SVG via `createElementNS`), `textContent` and `append(string)`. No `innerHTML`, no inline `style`, no inline handlers. `src/ui/dom.ts` refuses `on*`, `style` and `srcdoc` attributes and drops non-`https:` / non-relative URLs.
- Views never compute scores, dates or counts. They only format numbers that `src/core` already decided.
- Interaction is declarative: controls carry `data-action` (and forms `data-form`); `bindActions()` in `src/ui/actions.ts` turns DOM events into a typed `UiAction` for the controller.

## 7. Screens

| Step            | View                                | Key pieces                                                                                                                                                            |
| --------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 Landing       | `views/landing.ts`                  | Display pitch, "Try the demo student" (ember), "Start", three-move explainer, honesty line, "Just finished Class 10?" disclosure                                      |
| 1 Profile       | `views/profile.ts`                  | Year tiles, hours, role cards, interest chips, optional self-ratings, GitHub field with loading / evidence / 404 / 403 / network states and "Continue without GitHub" |
| 2 Skill gap     | `views/skill-gap.ts`                | Readiness ring, Have/Partial/Missing counts, top 3 gaps with evidence and "why this matters", all-skills meters                                                       |
| 3 Projects      | `views/projects.ts`                 | 3 cards with skills, 4 milestones and hours, recruiter view, README checklist, choose button                                                                          |
| 4 Opportunities | `views/opportunities.ts`            | Filters, ranked radar with month strip, official link, Google Calendar link, "Find live now" grounded results with source URLs                                        |
| 5 Polish        | `views/polish.ts`                   | GitHub bio, LinkedIn headline, About, character counts, copy buttons, evidence used                                                                                   |
| 6 This week     | `views/week.ts`, `views/checkin.ts` | Progress ring, checkbox tasks, per-task Calendar links, `.ics` download, check-in form, re-route proposal with approve/decline, week timeline                         |

Preview every screen with realistic data for Riya: run `npm run dev` and open `/src/ui/preview.html` (add `?view=all` to see every screen and state stacked). The preview page is not part of the production build.

## 8. Notes for integration

- Styles enter through `src/styles/index.css` (imports tokens → base → components → screens). Import it once from `src/main.ts`.
- UI-only constants (labels, ring geometry) live in `src/ui/constants.ts`, which reuses limits from `src/config.ts`. They can be folded into `src/config.ts` when the two workstreams merge.
- Suggested favicon: `public/icons/favicon.svg`.
