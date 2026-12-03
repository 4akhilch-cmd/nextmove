# Security

## Secrets

- `GEMINI_API_KEY` is read only by the serverless functions in `api/` (`process.env`). It is never sent to the browser, logged or returned. `GET /api/health` reports only whether a key is set.
- `.env*` files are git-ignored; `.env.example` holds empty placeholders.

## Defences

- **Content Security Policy** (`vercel.json`): `default-src 'self'`, no inline scripts or styles, self-hosted fonts, `frame-ancestors 'none'`, `object-src 'none'`.
- **Headers:** HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, strict `Referrer-Policy`, locked-down `Permissions-Policy`, COOP/CORP same-origin, `Cache-Control: no-store` on the API.
- **Input:** every API body is size-capped (413) and validated with strict zod schemas (400). Unknown fields are rejected.
- **Abuse:** per-IP sliding-window rate limit (429) on every AI endpoint.
- **Output:** model text is schema-validated, sanitised and length-capped; IDs, counts and minutes are re-imposed by rules after the model call. Grounded links must be HTTPS and come from grounding metadata.
- **DOM:** the UI never uses `innerHTML`; it builds nodes with `createElement` and `textContent`.
- **Privacy:** no accounts and no tracking. Student data stays in the browser's `localStorage`.

## Reporting

Please open a GitHub issue marked **security** (no exploit details), and the maintainer will follow up privately.
