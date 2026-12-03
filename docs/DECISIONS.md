# Architectural and Spec Decisions

This document records deliberate choices made where `docs/SPEC.md` left implementation details open. Each choice follows the principle of picking the simplest deterministic option that satisfies the spec.

## Phase 1: Scaffold & Tooling

- **Node & TypeScript:** Node 22+ target (`ES2022`), strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`, `verbatimModuleSyntax`).
- **ESLint:** `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`, `eslint-plugin-jsdoc` enforcing JSDoc on exported declarations in `src/`, `max-lines-per-function` capped at 40 lines (excluding blanks/comments), and explicit bans on `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, and `javascript:` URLs.
- **Playwright:** Configured with `desktop` and `mobile-360` (360×740) projects against Vite (`npm run dev` / `vite`), covering the full demo journey, GitHub error recovery, offline fallback, check-in re-routing approval, state export/import, and `@axe-core/playwright` light/dark accessibility scans across every step.
- **UI integration:** Temporary ESLint/Prettier exclusions for `src/ui`, `src/styles`, and `docs/DESIGN.md` were removed in Phase 5; the full repository is linted and typechecked together.

## Phase 5: Frontend Integration & Performance

- **Client bundle under 60 KB gzip (SPEC section 6):** Zod `.strict()` schemas validate every API request/response (`src/lib/schemas.ts`) and curated JSON file (`src/data/schemas.ts`, `src/data/index.ts`, verified in unit tests and CI). Browser entry modules (`src/app/*`) read curated JSON via `src/data/curated.ts` and validate `localStorage`/GitHub payloads with lightweight pure TypeScript validators, keeping the production JS bundle around ~40 KB gzip.
- **Live GitHub lookup rate-limit safety (`src/app/api-client.ts`):** Live browser lookups make only two public REST requests (`/users/{u}` and `/users/{u}/repos?per_page=100&sort=pushed`) instead of per-repo README fetches, avoiding GitHub's 60 req/hr unauthenticated rate limit while still inferring README/documentation presence from original repo descriptions.
- **Design preview isolation:** `src/ui/preview.html` remains available under `npm run dev` (`/src/ui/preview.html`) and is excluded from the production `dist/` bundle (Vite builds `index.html` only).

## Phase 6: Full Journey — Class 10 to First Job

- **Curated Telangana/India post-Class-10 pathways (`src/data/streams.json`):** Covers 12 real options across all 8 categories (Intermediate MPC/BiPC/MEC/CEC/HEC, Polytechnic diploma via TG POLYCET, ITI trades, TGBIE Vocational courses, Sports/SAI schemes, Performing & Fine Arts/Music, Design, and Defence NDA), with official HTTPS URLs and official exam names only — never fees, cutoff ranks, or invented dates.
- **RIASEC assessment & constraint ranking (`src/core/assessment.ts`, `src/core/streams.ts`):** Each RIASEC dimension is normalised by its maximum achievable score across the 10-question bank so no dimension is skewed. Stream fit blends 75% cosine similarity with 25% constraint compatibility (budget tier, target years before earning, relocation preference).
- **Journey landscape graph (`src/core/journey.ts`):** `buildJourneyGraph` builds a deterministic, JSON-serialisable 5-level directed graph (`Class 10 -> 12 Streams -> 27 Routes -> 38 Career Families -> 38 First-Job Milestones` = 116 nodes, within the 80–150 node target) with stable kebab IDs, `(depth, order)` layout hints (no pixel coordinates), node statuses (`explored | fits | chosen | current | future`), and `"you are here"` placement for `'class10'`, `'intermediate'`, and `'college'` starting stages.
- **Minimal UI wiring (`src/ui/views/discover.ts`):** Built strictly with existing components (`renderStepSection`, `renderChoiceGroup`, `renderCard`, `renderChip`, `renderButton`, `renderExternalLink`) ahead of the visual redesign, with `/api/explain-stream` providing schema-validated Gemini explanations and deterministic fallbacks.

## Phase 2: Curated Data & Loaders

- **Consistent skill IDs across roles:** Shared skills (such as `rest-apis`, `sql-databases`, `git`, `testing`, `docker`, `linux-shell`, `auth-security`, `python`) share the exact same `id` and `name` across roles, verified at load time by `src/data/index.ts`. This makes role-switch transferable-skill intersections exact and unambiguous.
- **Opportunities verification:** `src/data/opportunities.json` contains 21 recurring programs for Indian engineering students, each verified against official URLs and listing `usualMonths` (1–12) only—never invented dates. Programs whose official URLs or annual continuity were uncertain were omitted.
- **Demo student snapshot:** `src/data/demo-student.json` represents Riya (2nd-year B.Tech CSE, Hyderabad, targeting `backend`, 8 hrs/week) with 7 realistic repos (6 original + 1 fork) captured at `2026-11-28T10:00:00Z`, ensuring zero network dependency for the demo flow.

## Phase 3: Rules Engine (`src/core/`)

- **GitHub recency weighting (`src/core/github.ts`):** Only original (non-fork) repositories count as evidence. Each repo contributes an exponential recency weight $0.5^{\text{days} / 180}$ (180-day half-life); repos with `pushed_at: null` contribute weight `0` (still counted for existence, never promoted to `strong` on their own).
- **Skill gap status & top-3 ranking (`src/core/gap.ts`):**
  - When GitHub is connected (`evidence !== null`): matching original repos with summed recency weight $\ge 1.5$ rate `strong`; any matching original repo below `1.5` rates `partial`; zero matching repos with a `confident` or `learning` self-rating rate `partial` (honestly noting no public repo proof yet); otherwise `missing`.
  - When continuing without GitHub (`evidence === null`): self-ratings map directly (`confident` → `strong`, `learning` → `partial`, `none`/unset → `missing`), so students without public repos still receive an accurate readiness estimate.
  - Readiness percentage is `round((sum(weight * credit) / sum(weight)) * 100)` with credits `{ strong: 1, partial: 0.5, missing: 0 }`.
  - Top 3 gaps rank non-strong skills by weighted deficit `weight * (1 - credit)` descending, then `weight` descending, then `missing` before `partial`, then role order. This prioritises the skills costing the student the most readiness points.
- **Opportunity & project matching (`src/core/match.ts`):**
  - Opportunities default to `eligibleOnly: true` (filtering by `eligibleYears.includes(year)`), score `0.6 * roleMatch + 0.4 * interestOverlap`, and break ties by nearest upcoming `usualMonths`, then alphabetically.
  - Projects score `0.7 * topGapCoverage + 0.3 * interestOverlap`, breaking ties by total gap coverage, then alphabetically.
  - `blendMatchScore` implements the 70% rules / 30% embedding blend specified in SPEC section 3.
- **Weekly planner (`src/core/planner.ts`):**
  - Effective weekly minutes = `max(60, roundTo5(weeklyHours * loadFactor * 60))`.
  - Task counts: `< 4 h` → 3 tasks, `< 10 h` → 4 tasks, `>= 10 h` → 5 tasks.
  - Category mix follows `['learn', 'build', 'apply', 'learn', 'build']` (at most 1 `apply` task); missing project or opportunity slots fall back to `learn`, and `learnOnly` (exam weeks) sets all tasks to `learn`.
  - Minutes are allocated proportionally (`build: 1.5`, `learn: 1.0`, `apply: 0.5`), rounded to 5-minute increments with a 15-minute floor, and reconciled so task minutes sum strictly to the weekly budget.
  - `scaleProjectMilestones` re-scales a project's 4 milestones so each milestone averages one week of build time (`weeklyHours * 0.5`), rounded to 0.5-hour steps (minimum 0.5 h).
- **Check-in re-routing (`src/core/reroute.ts`):**
  - Load factor is clamped to `[0.3, 1.5]` and rounded to 2 decimal places.
  - Precedence for load adjustment: `examsThisWeek` (`× 0.5`, `learnOnly: true`) > `completion < 40%` (`× 0.7`) > two consecutive weeks `>= 90%` (`× 1.2`, capped at `1.5`) > `steady`.
  - A `newInterestRoleId` different from `currentRole.id` always generates a `RoleSwitchProposal` with `requiresApproval: true` and `status: 'pending'` (never auto-switched), showing the skill intersection (`transferableSkills`) and new non-strong skills (`newGaps`), even if a load adjustment also fired.
- **Calendar exports (`src/core/ics.ts`, `src/core/calendar.ts`):**
  - `.ics` output uses CRLF line endings, RFC 5545 text escaping, control-character stripping, floating local `DTSTART`/`DTEND` (default 18:00), UTC `DTSTAMP`, and UTF-8 byte-accurate 75-octet line folding.
  - Google Calendar opportunity links schedule an all-day reminder in the nearest `usualMonths` (today if already in a usual month, otherwise the 1st of the nearest usual month), explicitly noting to verify exact dates on the official site.

## Phase 4: API & Gemini (`src/lib/`, `api/`)

- **SDK & retries (`src/lib/gemini.ts`):** Uses `@google/genai` `GoogleGenAI` (`models.generateContent` with `config.responseMimeType`, `config.responseSchema`, `config.tools: [{ googleSearch: {} }]`, `config.abortSignal`; `models.embedContent`). Every call races an `AbortController` + hard 10 s timer and retries at most once on HTTP 429 or 503.
- **Caching (`src/lib/http.ts`, `src/lib/cache.ts`):** Responses are cached for 1 hour (200-entry LRU) keyed by canonical SHA-256 hash of the validated request, caching only `source: 'ai'` results so a temporary AI outage or missing key never poisons the cache. `/api/match` also caches per-text embeddings separately.
- **Two-step Google Search grounding (`api/live.ts`):** Step 1 runs a grounded search call (`tools: [{ googleSearch: {} }]`) and extracts verified `https://` sources from `groundingMetadata.groundingChunks`. Step 2 formats up to 5 items referencing 0-based `sourceIndex` values into that verified source list, guaranteeing every returned `sourceUrl` comes directly from Google Search grounding metadata (never model-hallucinated URLs). If grounding returns no verified sources or fails, `/api/live` falls back cleanly so the UI shows the curated radar only.
- **Post-call rule enforcement:** `/api/projects` filters model-returned `skills` to valid `role.skills` IDs and re-scales all 4 milestone hours via `scaleProjectMilestones`; `/api/week` rebuilds tasks strictly from the input task list so counts, IDs, categories, and minutes can never be altered by the model.
- **Local development (`vite.config.ts`):** A Vite dev-server plugin loads server-only `.env` keys into `process.env` (never exposed to browser bundles) and mounts whitelisted `api/*.ts` handlers at `/api/*` via `ssrLoadModule`.
