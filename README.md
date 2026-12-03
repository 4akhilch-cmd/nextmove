# NextMove: your next move, marked in red pen

> **An AI career OS for Indian students, from Class 10 to a first job.** NextMove reads what you have actually built, shows the exact gap to the role you want, and gives you a weekly plan of skills, projects and opportunities that adapts as you go.
>
> **Rules decide. Gemini explains.**

**Live demo:** https://nextmove-seven-dun.vercel.app (no login; click **Try the demo student** for the full journey with zero typing)

![NextMove landing page: the Class 10 fork, a fog of options and one red-pen route](docs/screenshot.png)

Built for **PromptWars × InTheLoop** (Hack2skill × Google for Developers), problem statement **"AI-Powered Career OS"**. Written with **Google Antigravity**, powered by **Gemini**.

---

## 1. The problem

> "From career confusion to career clarity": a personal AI career companion that understands a student and keeps guiding them to their goal. Not another job portal, resume builder or chatbot.

**Persona: Riya, 2nd-year B.Tech CSE, Hyderabad.** "I know some Python and did a college project. I don't know which role to aim for, which skills I'm missing, which projects to build, which hackathons to join, or how to get my first internship."

The confusion starts earlier, too: after Class 10, every student's notebook has "MPC? BiPC? NEET? abroad?" scribbled in the back pages. NextMove is the editor that takes that page and marks one clear route.

### Building blocks covered

| #   | Block                        | In NextMove                                                                                          |
| --- | ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| 1   | Discover                     | Stage picker (Class 10 / Intermediate / College), RIASEC interest check, stream fit with reasons     |
| 3   | Learn & upskill              | Evidence-based skill gap against a real role, readiness score, top 3 gaps with learning links        |
| 4   | Build & showcase             | 3 portfolio projects that close your gaps, milestones scaled to your weekly hours, README checklist  |
| 5   | Discover opportunities       | Curated radar ranked by eligibility + **live** opportunities via Gemini Grounding with Google Search |
| 6   | Professional identity (lite) | GitHub bio, LinkedIn headline and About paragraph, built only from your evidence                     |
| 7   | Internships & jobs (lite)    | Internship/hackathon timing in the radar, calendar reminders                                         |
| 8   | **Personal AI career agent** | Weekly plan, progress tracking, `.ics` calendar export, weekly check-in that **reroutes** the plan   |

### Why it is not a chatbot, a portal or a resume builder

- **No open chat box.** The student moves through a guided journey and approves every decision (for example, a role switch).
- **No scraped job feed.** Opportunities are curated or grounded with a cited source URL.
- **No CV generator.** Profile copy is short, evidence-only and editable.

---

## 2. Rules decide, Gemini explains

Every number the student sees (readiness %, gap status, hours, task count, reroute load) comes from **deterministic, unit-tested rules** in `src/core`. Gemini writes the human part: why a gap matters, project ideas, friendlier task wording, profile copy, live opportunity search. Gemini output is schema-validated (zod), sanitised and post-filtered, so it **cannot change** counts, minutes, categories or skill IDs. If Gemini is slow, overloaded or missing, every endpoint returns a deterministic fallback tagged `source: "fallback"`, so the app never breaks.

```mermaid
flowchart LR
  U[Student browser] -->|evidence| GH[GitHub public API]
  U --> UI[src/ui views]
  UI --> APP[src/app controller + state]
  APP --> CORE[src/core rules engine<br/>gap · planner · reroute · match · streams · ics]
  APP -->|POST JSON| API[Vercel functions api/*]
  API --> LIB[src/lib<br/>zod schemas · sanitise · cache · rate limit]
  LIB --> GEM[Gemini API<br/>generateContent · embeddings · Google Search grounding]
  LIB -->|on error| FB[Deterministic fallback from src/data]
  APP --> LS[(localStorage nextmove.v1)]
```

---

## 3. Evaluation scorecard

| Criterion                       | Implementation                                                                                                                                                                                                                                                       | Files                                                                                          | Proof                                                                            |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **Code Quality**                | TypeScript strict, ESLint (typescript-eslint + jsdoc) and Prettier, every tunable in one config module, small pure functions, JSDoc on every export                                                                                                                  | `src/config.ts`, `eslint.config.mjs`, `tsconfig.json`                                          | `npm run lint && npm run typecheck`                                              |
| **Security**                    | API key server-side only, strict CSP (`script-src 'self'`, no inline, self-hosted fonts), HSTS, `X-Frame-Options: DENY`, zod-validated request bodies, body size cap (413), per-IP sliding-window rate limit (429), output sanitising, no `innerHTML`                | `vercel.json`, `src/lib/http.ts`, `src/lib/ratelimit.ts`, `src/lib/sanitise.ts`, `SECURITY.md` | `tests/unit/lib-http.test.ts`, `tests/unit/lib-sanitise-cache-ratelimit.test.ts` |
| **Efficiency**                  | Vanilla TS + Vite (no framework runtime), TTL-LRU cache for Gemini answers and embeddings, timeouts with one retry, flash-lite model, demo student works offline                                                                                                     | `src/lib/cache.ts`, `src/lib/gemini.ts`, `vite.config.ts`                                      | `npm run build` (bundle size printed)                                            |
| **Testing**                     | Vitest unit tests for every rule and API handler with Gemini mocked (success, malformed JSON, schema violation, timeout, missing key → fallback, 400/413/429), ≥ 95% coverage enforced on `src/core` and `src/lib`, Playwright journeys on desktop and 360 px mobile | `tests/unit/*`, `tests/e2e/*`, `vitest.config.ts`, `.github/workflows/ci.yml`                  | `npm run test:coverage`, `npm run e2e`                                           |
| **Accessibility**               | WCAG 2.2 AA: semantic sections with headings, keyboard-reachable everything, 3 px visible focus rings, ≥ 4.5:1 contrast, decorative art `aria-hidden`, live regions for async results, all motion disabled under `prefers-reduced-motion`                            | `src/ui/**`, `src/styles/**`                                                                   | `tests/e2e/a11y.spec.ts` (axe-core: zero serious/critical)                       |
| **Problem Statement Alignment** | Covers the full journey (Class 10 stream → college skills → projects → opportunities → first internship) with block 8, the weekly agent, tying it together; not a chatbot, portal or resume builder                                                                  | `src/core/journey.ts`, `src/core/planner.ts`, `src/core/reroute.ts`                            | `tests/e2e/journey.spec.ts`                                                      |
| **Google Services Usage**       | Gemini `generateContent` with JSON schemas, Gemini embeddings for matching, Grounding with Google Search for live opportunities, Google Calendar links + `.ics`, built in Google Antigravity                                                                         | `src/lib/gemini.ts`, `api/*.ts`, `src/core/calendar.ts`                                        | `tests/unit/lib-gemini.test.ts`, `GET /api/health`                               |

---

## 4. Requirements traceability

| Expected deliverable   | Feature                                                                 | Files                                                                          | Tests                                               |
| ---------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------- |
| Understand the student | Profile + GitHub evidence profile (languages, recency, READMEs, stars)  | `src/core/github.ts`, `src/ui/views/profile.ts`                                | `github.test.ts`                                    |
| Career discovery       | Stage picker, RIASEC check, stream fit with reasons                     | `src/core/assessment.ts`, `src/core/streams.ts`, `api/explain-stream.ts`       | `assessment-streams-journey.test.ts`                |
| Skill roadmap          | Skill gap with evidence strings, readiness %, top 3 gaps + Gemini "why" | `src/core/gap.ts`, `api/explain.ts`                                            | `gap.test.ts`, `api-handlers.test.ts`               |
| Build & showcase       | 3 projects, milestones scaled to weekly hours                           | `api/projects.ts`, `src/data/roles.json`                                       | `api-handlers.test.ts`                              |
| Opportunities          | Rule + embedding match (70/30), live grounded search with sources       | `src/core/match.ts`, `api/match.ts`, `api/live.ts`                             | `match.test.ts`                                     |
| Professional identity  | Evidence-only bio, headline, About                                      | `api/profile.ts`, `src/ui/views/polish.ts`                                     | `api-handlers.test.ts`                              |
| Personal AI agent      | Weekly plan, tracking, `.ics`, check-in reroute with student approval   | `src/core/planner.ts`, `src/core/reroute.ts`, `src/core/ics.ts`, `api/week.ts` | `planner.test.ts`, `reroute.test.ts`, `ics.test.ts` |
| Persistence            | Versioned localStorage, JSON export/import                              | `src/app/state.ts`                                                             | `journey.spec.ts`                                   |

---

## 5. Google services

| Service                      | Used for                                                                                                     | Where                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| Gemini API (`@google/genai`) | Gap explanations, project ideas, weekly task wording, profile copy, stream explanations (JSON-schema output) | `src/lib/gemini.ts`, `api/*.ts`           |
| Gemini embeddings            | Semantic match of opportunities and projects to the student                                                  | `api/match.ts`                            |
| Grounding with Google Search | Live, cited opportunities ("verify on the official site")                                                    | `api/live.ts`                             |
| Google Calendar              | One-click reminders + `.ics` week export                                                                     | `src/core/calendar.ts`, `src/core/ics.ts` |
| Google Antigravity           | The whole codebase was written with Antigravity agents                                                       | —                                         |

---

## 6. Run, test, deploy

```bash
npm ci
cp .env.example .env.local   # add your own GEMINI_API_KEY (never commit it)
npm run dev                  # http://localhost:5173
npm run check                # lint + typecheck + coverage + build + e2e
```

Deploy: import the repo in Vercel (framework: Vite) and set the environment variables below. The app works without a key (fallback mode); `GET /api/health` shows whether AI is configured.

| Variable                | Default                    | Purpose                                  |
| ----------------------- | -------------------------- | ---------------------------------------- |
| `GEMINI_API_KEY`        | —                          | Server-side Gemini key (Vercel env only) |
| `GEMINI_MODEL`          | `gemini-flash-lite-latest` | Primary text model                       |
| `GEMINI_FALLBACK_MODEL` | `gemini-flash-lite-latest` | Fallback text model on 429/503 overload  |
| `GEMINI_EMBED_MODEL`    | `gemini-embedding-001`     | Embedding model                          |

---

## 7. Accessibility, security, limitations

- **Accessibility:** targets WCAG 2.2 AA and is checked by axe-core on every step. All animation (the opening light beam, pen strokes, highlighter) is skipped under `prefers-reduced-motion`.
- **Security:** see [SECURITY.md](SECURITY.md). No secrets in the repo; all model calls go through the server.
- **Limitations:** curated data (roles, streams, opportunities) covers common Indian paths, not every path; live search results must be verified on the official site; state lives in the browser only.

**Built with Google Antigravity** and Gemini.
