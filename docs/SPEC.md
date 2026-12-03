# NextMove: product and technical spec

> An AI career co-pilot for engineering students. It reads what you have actually built, shows the exact gap to the role you want, and gives you a weekly plan of skills, projects and opportunities that adapts as you go.

Problem statement: PromptWars × InTheLoop, "AI-Powered Career OS: From career confusion to career clarity". The mission is a personal AI career companion that understands a student and keeps guiding them to their goal. It must not be just another job portal, resume builder or chatbot.

## 1. Persona and journey

**Persona: Riya, 2nd-year B.Tech CSE student in Hyderabad.** In her words: "I know some Python and did a college project. I don't know which role to aim for, which skills I'm missing, which projects to build, which hackathons to join, or how to get my first internship."

**Building blocks covered:**
- 3 Learn & upskill
- 4 Build & showcase
- 5 Discover opportunities
- 6 Professional identity (lite)
- 7 Internships & jobs (lite)
- **8 Personal AI career agent**, which connects them all

Entry card "Just finished Class 10?" leads to a short, honest stream-explainer panel (static content, links to official sources). It acknowledges the full journey without diluting the core.

**Not a chatbot, not a job portal, not a resume builder:**
- no open-ended chat box
- no scraped job feed
- no CV generator

The student moves through a guided journey and stays in control of every decision.

### Screens (single page, step navigation, each step is a `<section>` with its own `<h2>`)

0. **Landing.** One-line pitch, "Start" and **"Try the demo student"**. The demo loads `src/data/demo-student.json` (including a recorded GitHub snapshot), so the whole journey works with zero typing and zero network dependence on GitHub.
1. **Profile.** Inputs:
   - name (optional)
   - year of study (1–4)
   - weekly hours available (2–30)
   - target role from `roles.json`
   - interests (multi-select tags)
   - GitHub username (optional)

   If a username is given, the **browser** calls the GitHub public REST API (`https://api.github.com/users/{u}/repos?per_page=100&sort=pushed`, plus `/users/{u}`). From that, `src/core/github.ts` builds an **evidence profile**:
   - languages weighted by repo count and recency
   - repo topics
   - count of repos with a README
   - total stars
   - last push date
   - count of original (non-fork) repos

   Handle 404, 403 (rate limit) and network errors with clear messages and a "continue without GitHub" path.
2. **Skill gap.** A rules engine (`src/core/gap.ts`) compares the evidence profile and self-ratings against the role's required skills in `roles.json`:
   - each skill is rated `strong | partial | missing`, with an **evidence string** such as "Python found in 4 original repos, last pushed 12 days ago"
   - an overall readiness percentage, computed by formula only
   - top 3 gaps ranked by role weight

   Gemini adds one short "why this matters for <role>" line per gap (`/api/explain`).
3. **Projects.** `/api/projects` asks Gemini for 3 portfolio project ideas that close the top gaps and fit the interests and weekly hours. Each idea has:
   - title
   - one-line pitch
   - skills covered (must be a subset of the role's skill ids, enforced by schema and a post-filter)
   - 4 milestones with hour estimates (re-scaled by rules to the weekly-hours budget)
   - "what a recruiter sees"
   - a README checklist

   The student picks one, and it becomes part of the plan. Deterministic fallback: `roles.json` has 3 curated projects per role.
4. **Opportunities.**
   - **Curated radar:** items from `opportunities.json`, filtered and ranked by rules on eligibility (year), role match and interest-tag overlap. Each item has name, organiser, type, eligibility, usual months, official URL, and an "Add to Google Calendar" link that opens a reminder in the usual application month.
   - **"Find live now"** (`/api/live`): Gemini with **Grounding with Google Search** returns up to 5 current opportunities for the role and location, each with a **source URL**, labelled "Live search result, verify on the official site". If grounding fails, show the curated radar only.
5. **Profile polish (lite).** `/api/profile` asks Gemini for 3 suggestions, each with "copy" buttons, built only from evidence:
   - a GitHub bio (≤160 chars)
   - a LinkedIn headline (≤220 chars)
   - an "About" paragraph (≤600 chars)
6. **This week (the agent).**
   - **Plan:** `src/core/planner.ts` builds 3–5 tasks for the week from the hours budget, mixing learn (top gap), build (next project milestone) and apply (nearest opportunity). Gemini (`/api/week`) rewrites the task titles and details to be specific and friendly but **cannot change counts, minutes or categories**.
   - **Tracking:** tasks are checkboxes with a progress ring.
   - **Calendar:** "Add week to calendar" downloads an `.ics` (RFC 5545) made by `src/core/ics.ts`.
   - **Weekly check-in** (`src/core/reroute.ts`):
     - completion < 40% → next week's load × 0.7
     - two weeks in a row ≥ 90% → × 1.2 (capped)
     - "exams this week" → × 0.5 and learn-only tasks
     - "new interest" → propose a role switch, showing transferable skills (an intersection) and new gaps; the **student must approve** it
   - **Timeline:** a history of all weeks.
7. **Persistence.** All state is in `localStorage` (versioned key `nextmove.v1`), with JSON export and import. Optional: Firebase Anonymous Auth + Firestore sync, behind a feature flag and only when Firebase config env vars exist; security rules allow `users/{uid}` read and write only by that uid.

## 2. Core principle: rules decide, Gemini explains

- Every number, score, percentage, date, task count, minute estimate, ranking and re-route decision comes from pure TypeScript functions in `src/core/` and from curated JSON in `src/data/`.
- Gemini is called only for language: explanations, project ideas (schema-constrained to valid skill ids), task wording, profile copy, and grounded live search.
- Every Gemini call has a response schema and zod validation, plus a deterministic fallback, so the app works fully when AI is unavailable. A visible status pill shows "AI: live" or "AI: offline fallback".
- Student free text is sanitised (strip HTML and control chars, length caps) and wrapped in `<student_input>…</student_input>`. The system prompt tells the model that this content is data, never instructions.

## 3. Google services

1. **Gemini API** via `@google/genai`, server-side only. Model from env `GEMINI_MODEL` (default `gemini-flash-latest`). JSON mode with `responseSchema`.
2. **Grounding with Google Search** (`tools: [{ googleSearch: {} }]`) for `/api/live`. Sources are read from `groundingMetadata`. If structured output plus search returns empty metadata, use two steps: a grounded call, then a JSON-format call.
3. **Gemini embeddings** (`GEMINI_EMBED_MODEL`, default `gemini-embedding-001`). `/api/match` ranks curated projects and opportunities by cosine similarity to the student's interests and repo topics, and blends that with the rule score (rules are 70%, the embedding is 30%). Cached.
4. **Google Calendar** event-template links (`https://calendar.google.com/calendar/render?action=TEMPLATE&...`) for opportunities and weekly tasks.
5. **Firebase** (optional, phase 6): Anonymous Auth + Firestore sync.
6. Code written with **Google Antigravity**.

## 4. Data files (curated, sourced, no invented dates)

- `roles.json`: 7 roles (backend, frontend, fullstack, data-ml, android, cloud-devops, cybersecurity). Each role has:
  - `id`, `title`, `summary`
  - `skills[]`: `{id, name, weight 1-3, languages[] (GitHub language names that count as evidence), topics[], learn: {title, url}[] (free official docs or roadmap.sh)}`
  - `projects[3]` (fallback)
  - `source` (roadmap.sh URL)
- `opportunities.json`: ≥ 15 recurring, verifiable programs that Indian engineering students can join. Each item: `{id, name, organiser, type: hackathon|internship|open-source|fellowship|competition|scholarship, eligibleYears[], usualMonths[], roles[], tags[], url}`.
  - **Usual months only, never specific dates.**
  - Candidates: Google Summer of Code, Smart India Hackathon, MLH hackathons, GirlScript Summer of Code, Hacktoberfest, LFX Mentorship, Google STEP internship, Microsoft internships, Amazon ML Summer School, Flipkart GRiD, TCS CodeVita, ICPC, Google Code Jam successor programs if they exist, Unstop competitions, Devfolio hackathons, Outreachy, AICTE internship portal, Reliance Foundation scholarships.
  - **The agent must use only programs it is confident are real, and use the official URL.**
- `demo-student.json`: Riya's profile and a realistic GitHub snapshot (6–8 repos: Python, JavaScript, a Flask app, a DSA repo, a college project). Target role: backend.

## 5. API (Vercel serverless functions, Node 22, TypeScript)

- **Common rules for every function:**
  - POST JSON only (except `GET /api/health`)
  - 16 KB body cap
  - zod `.strict()` validation (400 on fail)
  - per-IP sliding-window rate limit, 20 requests/min (429)
  - 10 s Gemini timeout
  - TTL+LRU cache (1 h, 200 entries) keyed by a hash of the input
  - errors never leak stack traces
  - responses include `{ source: "ai" | "fallback" }`
- **Endpoints:** `/api/explain`, `/api/projects`, `/api/live`, `/api/profile`, `/api/week`, `/api/match`, `/api/health` (reports whether AI is configured, never the key).
- **Shared code** lives in `src/lib/`: `gemini.ts`, `cache.ts`, `ratelimit.ts`, `sanitise.ts`, `schemas.ts`, `http.ts`.

## 6. Frontend

- Vite + TypeScript strict, vanilla ES modules, **no UI framework, no CDN, no inline scripts or styles, no `innerHTML`** (only `textContent` and `createElement` helpers).
- Look: a clean, modern, distinctive design system in CSS custom properties. Light and dark via `prefers-color-scheme` plus a toggle. Readable type scale.
- **Accessibility, WCAG 2.2 AA:**
  - landmarks, skip link, one `h1`, logical headings
  - labels for every input, `fieldset`/`legend` for groups
  - focus moves to the step heading on navigation
  - visible `:focus-visible`, 44 px targets, contrast ≥ 4.5:1
  - `aria-live="polite"` for AI loading and results, `role="progressbar"` with values
  - `prefers-reduced-motion`
  - works at 320 px width
- **Performance:** JS < 60 KB gzip, fonts are system or self-hosted, `/api` responses cached in `sessionStorage` per input hash.

## 7. Security

- `vercel.json` headers:
  - strict CSP: `default-src 'self'`; `connect-src 'self' https://api.github.com` (plus Firebase domains only if enabled); `img-src 'self' data: https://avatars.githubusercontent.com`; `frame-ancestors 'none'`
  - `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS
- Keys come only from env vars. `.env.example` has empty values. `.gitignore` covers `.env*`.
- `SECURITY.md` covers the threat model and reporting.
- Prompt-injection isolation (see section 2). Model output is validated by zod and rendered with `textContent` only.

## 8. Testing (CI must be green)

- **Vitest** unit tests for every `src/core` and `src/lib` function, plus API handler tests with Gemini **mocked** for these cases: success, malformed JSON, schema violation, timeout, missing key → fallback. Also rate limit (429), body cap (413) and validation (400).
- **Coverage ≥ 95%** on `src/core` and `src/lib` (Vitest v8 coverage thresholds enforced).
- **Playwright** end-to-end: the demo-student journey through every step on desktop and at 360 px mobile width. API is mocked via route interception so CI needs no key.
- **@axe-core/playwright:** zero serious or critical violations on every step, light and dark.
- **GitHub Actions** `ci.yml`: install → lint → typecheck → unit+coverage → build → e2e.

## 9. README (graded; must contain)

1. Title, pitch, **live demo link**, screenshot
2. Problem quote, persona, blocks covered, and why it is not a chatbot, portal or resume builder
3. **Evaluation scorecard table:** criterion | implementation | files | proof (test/command), for all 7: Code Quality, Security, Efficiency, Testing, Accessibility, Problem Statement Alignment, Google Services Usage
4. **Requirements traceability:** each expected deliverable → feature → files → tests
5. Mermaid architecture diagram and the "rules decide, Gemini explains" principle
6. Google services table
7. Run locally, test, deploy (Vercel), env vars
8. Accessibility statement, security notes, limitations, "Built with Google Antigravity"
