# Restyle brief: "The Sketchbook" (replaces "The Opening")

**Goal:** restyle every screen of NextMove to the approved hero in [`hero-reference.html`](hero-reference.html). Open that file in a browser first: it is the source of truth for the look, motion and tone. The logic, data, API and tests stay as they are. This is a presentation-layer change in `src/ui/**`, `src/styles/**`, `index.html` and `docs/DESIGN.md` only.

## 1. The idea

Every Indian student's career confusion lives in the back pages of a notebook: "IIT? NEET? abroad?" scribbled, crossed out and rewritten. NextMove is the **editor** who takes that page and marks one clear route in red pen.

- **Printed layer = the system.** Inter Tight 800/900 headlines, IBM Plex Mono labels, black "label-maker" tags (black rectangle, white bold text). Crisp, Swiss, adult.
- **Hand layer = the human.** Kalam (300 for pencil, 700 for pen) for annotations only. Never use it for body copy or buttons.
- **Mature, editorial wit, not childish.** Use proofreader marks (strike-through, caret ‸ inserts, "stet"), footnotes (¹), folios ("§ 03 — Skill gap · p. 12"), circled numbers. No stick figures, emoji, Post-its or cartoon doodles.

## 2. Tokens (put in `tokens.css`; replace the old chess tokens)

| Token           | Value                                     | Use                                                                                                                  |
| --------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `--paper`       | `#F3EFE4`                                 | page background plus a dot grid (`radial-gradient(circle, rgba(40,40,40,.22) 1px, transparent 1.4px) 0 0/24px 24px`) |
| `--ink`         | `#111111`                                 | text, borders, primary buttons, label-maker tags                                                                     |
| `--graphite`    | `#2E2E2C`                                 | pencil handwriting, secondary text (≥ 4.5:1 on paper)                                                                |
| `--muted`       | `#55534C`                                 | captions, mono labels                                                                                                |
| `--pen`         | `#D3261C`                                 | **your route only**: the next move, the selected option, circles, strikes, the primary CTA accent                    |
| `--blue-ink`    | `#1E3AB8`                                 | "fits you" ticks and secondary links (handwritten ✓ 68% fit)                                                         |
| `--highlighter` | `#FFE14A` with `mix-blend-mode: multiply` | hover and focus emphasis, the "this week" item                                                                       |
| `--tape`        | `rgba(236,222,170,.75)`                   | masking tape holding cards                                                                                           |

Fonts are already self-hosted: import [`src/styles/fonts.css`](../../src/styles/fonts.css) (files in `public/fonts`). Keep the CSP `font-src 'self'`. Remove any Google Fonts links.

## 3. Components

- **Card** = a sheet taped to the page: `--paper` background, 2px `--ink` border, `8px 8px 0 var(--ink)` offset shadow, optional two tape strips at the top corners. No rounded corners, no blur and no glassmorphism.
- **Primary button**: black fill, white Inter Tight 800, a red `→`. Secondary: a blue-ink handwritten underlined link.
- **Label-maker tag**: a black rect with white Inter Tight 800, used for stages, roles and the stepper's current step.
- **Hand circle**: an SVG wobbly ellipse in `--pen`, drawn with a stroke-dash animation, around the one thing that matters on each screen.
- **Pencil fog**: many options in Kalam 300 at 4 blur depths, slightly rotated, some struck through. Hovering or focusing near them sharpens them and adds a highlighter swipe.
- **Proof marks**: a strike-through plus a caret insert for "before → after" (the skill-gap fix, rerouting).
- **Footnotes and folios**: mono, small, `--muted`, red numerals.

## 4. Screen by screen

1. **Landing / hero**: port `hero-reference.html` faithfully, keeping all of the following:
   - the title proof edit (tick, strike "1,000", "‸ your one", "stet the rest.", footnote)
   - the pencil fog with the hover highlighter, driven by `buildJourneyGraph()` from `src/core/journey.ts` and not by hard-coded words, where possible
   - the red-pen route with self-drawing circles
   - the **opening light beam** (a golden streak from School along the route into the CTA card, then a card glow pulse, then gone)
   - the taped CTA card and the ticker
2. **Discover (stage picker plus Class 10 streams)**: the stage picker is three label-maker tabs. The stream options are the pencil fog. The recommended stream gets circled in red, and the fits get blue-ink ticks.
3. **Profile**: looks like a filled-in form page, with printed field labels and the answers in the input font (not Kalam). Validation errors are written in red pen next to the field.
4. **Skill gap**: a **marked test paper**. Each skill is a row with a mono evidence line. Strong skills get a blue ✓, missing ones a red ✗ with the fix inserted as a proof caret. The readiness % is a big red circled number ("47/100") like a teacher's mark.
5. **Projects**: three taped index cards. The chosen one is circled. The checklist items are hand-ticked boxes.
6. **Opportunities**: newspaper-clipping cards (slightly rotated, taped) with source chips. "Live" items get a small printed `LIVE · Google Search` tag.
7. **This week**: a planner page with dated rows. The current task gets the highlighter, and done tasks are struck through in pencil. Calendar/ICS buttons are secondary links.
8. **Check-in / reroute**: the old plan struck through, the new one inserted with a caret, plus a red margin note explaining why.

## 5. Motion and accessibility (non-negotiable)

- Every animation (beam, pen drawing, circles, highlighter sweep, ticker) is disabled under `prefers-reduced-motion: reduce`, and the final state shows instantly.
- Keep the WCAG 2.2 AA axe tests green:
  - text contrast ≥ 4.5:1 (blurred fog words are decorative: `aria-hidden`, and the SVG has a proper `role="img"` plus `aria-label`)
  - focus rings: 3px `--pen` outline with an offset
  - all interactions keyboard-reachable; the hover-only highlighter must also work on focus
- No `innerHTML`. Keep building DOM with `createElement` and `textContent` as now.

## 6. Done means

- `npm run lint && npm run typecheck && npm run test:coverage && npm run build && npx playwright test` are all green.
- Update `docs/DESIGN.md` to describe "The Sketchbook" (replacing "The Opening").
- Use conventional commits, e.g. `feat(ui): sketchbook design system`, `feat(ui): sketchbook hero with journey fog and light beam`, `style(ui): restyle skill gap as marked paper`. Do not push.
