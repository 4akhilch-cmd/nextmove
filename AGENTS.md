# Rules for the coding agent

This repo is graded by an automated AI judge on: **Code Quality, Security, Efficiency, Testing, Accessibility, Problem Statement Alignment, Google Services Usage.** Every change must keep or improve all seven. Human judges then watch a live demo of one student's journey.

## Always
- Follow `docs/SPEC.md`. Don't add features outside it: no login screen, no chat box, no job scraping, no resume/CV generator.
- **Stack:**
  - TypeScript strict (`"strict": true`, `noUncheckedIndexedAccess`) everywhere
  - Vite frontend in `src/`, vanilla ES modules, no UI framework, no CDN
  - Vercel serverless functions in `api/`
  - `@google/genai` for Gemini
  - `zod` for validation
- **Rules decide, Gemini explains:**
  - Numbers, scores, dates, counts, rankings and decisions come only from `src/core/` and `src/data/`.
  - Gemini output is always schema-validated and has a deterministic fallback.
- **Untrusted input and output:**
  - Treat all user text and all model output as untrusted.
  - Sanitise input and wrap it in `<student_input>` tags in prompts.
  - Render with `textContent` only.
  - Never use `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval`, `new Function`, inline scripts, inline styles or inline event handlers.
- **Secrets:** never commit them. Keys only from `process.env`. Keep `.env.example` with empty values.
- **Code style:**
  - Small pure functions (~40 lines max).
  - Constants in `src/config.ts`, no magic numbers elsewhere.
  - JSDoc on every exported function, type and module.
- **Tests:**
  - Every new function gets Vitest tests.
  - Keep coverage ≥ 95% on `src/core` and `src/lib`.
  - Mock Gemini in tests, so no test needs a network or a key.
- **Check after every phase:**
  - Run `npm run lint && npm run typecheck && npm run test:coverage && npm run build`.
  - Fix everything before moving on.
  - Report the counts (tests passed, coverage %).
- **Accessibility:** WCAG 2.2 AA (see SPEC section 6). Verify with Playwright + axe in `tests/e2e`.
- **Git:**
  - Branch `main`, small commits with clear conventional messages (`feat:`, `test:`, `docs:`, `chore:`).
  - Commit after each green phase.
  - Do not push. The human pushes.
- **Unclear spec:** if something in the spec is unclear, choose the simplest option that satisfies it, and note the choice in `docs/DECISIONS.md`.
