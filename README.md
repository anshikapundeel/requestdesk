# RequestDesk
Service request triage: submit → AI suggestion → human review → approval → audit. Synthetic data only.

## Quick start
`docker compose up --build`, then open http://localhost:3000

| User | Password |
|---|---|
| reviewer | demo-review |
| requester | demo-request |

Real AI (optional): copy `.env.example` to `.env`, set `AI_PROVIDER=claude` and `ANTHROPIC_API_KEY`. Request text is then sent to Anthropic.

## Architecture
Next.js page → `app/api` → PostgreSQL ← `worker.ts` → provider (`lib/core.ts`). The `jobs` table is the queue (lease, 3 attempts, then manual review).

## Assessment of the prototype (`prototype/server.mjs`, illustrative)
Trace: button → `POST /api/submit` → `rows` array in memory → `fakeAI()` inline → HTML via `innerHTML`.

| Evidence | User impact | Fix | Decision |
|---|---|---|---|
| Arrays in memory | Restart loses work | PostgreSQL | Replace |
| Empty text accepted | Junk in queue | Zod on server, form rules on client | Replace |
| Anyone can POST approve | Unreviewed approvals | Role check | Replace |
| Approve twice, two audit lines | Misleading history | State guard, unique constraint | Replace |
| Text put into `innerHTML` | Script injection | React escaping | Replace |
| `console.log` of the body | Sensitive text in logs | Log IDs and error codes only | Replace |
| Inline stub, unvalidated, no timeout | A real provider could stall or break intake | Worker, timeout, schema | Refactor |
| Single intake-and-triage flow | Easy to understand | Same flow | Keep |

## Delivery plan (estimates)
1. P0, 1–2 days: persistence, validation, auth, safe rendering. **First stable milestone, with item 2.**
2. P0, 1–2 days: job, retries, idempotent approval, tests.
3. P1, 2–4 days: real identity, per-requester view, rate limits, pagination.

## Staging runbook (nothing is deployed)
- Variables: `DATABASE_URL`, `AI_PROVIDER`, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`.
- Before any shared host: replace demo accounts and database password, add TLS.
- Deploy: back up with `pg_dump`, run `npm run migrate`, start web and worker.
- Check: `GET /api/health` (web and database only; watch worker logs too).
- Smoke: submit, wait for `needs_review`, approve, check three audit entries.
- Rollback: redeploy the previous tag. If the schema changed, restore the backup.

## 90-second walkthrough
1. 0–25s: `node prototype/server.mjs`, open port 4000, submit, click Approve twice: duplicate audit lines.
2. 25–40s: show the matching rows in the assessment.
3. 40–90s: in the app, submit, edit the suggestion, approve. The form closes, and the audit shows one approval.

## Checks
`npm run lint`, `npm test`, `npm run build`, `npm run typecheck`, and, with Compose running, `DATABASE_URL=postgres://demo:demo@localhost:5432/desk npm run test:e2e`.

## Known gaps
CI passes lint, unit tests, production build, type check, Docker Compose startup and the API end-to-end test. No lockfile, screenshots or browser-level testing yet. Sign-in is demo-only Basic auth. The retry-to-manual-review path has no test.
