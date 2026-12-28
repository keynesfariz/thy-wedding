# ThyWedding

Digital wedding invitation platform built with Next.js 16.5 (Cache Components + Partial Prefetching), Supabase, and Tailwind CSS v4.

## Development

```bash
bun install
cp -n .env.example .env.local
supabase start
supabase status -o env
```

With Docker running and the Supabase CLI installed, use the local values
shown by the last command to fill in `.env.local`. Follow the variable
mapping in `.env.example` and keep the service role key server-side.

```bash
bun run dev
```

`bun run dev` checks that the app points to the local Supabase stack and that
its migration history matches the checkout. To check separately, run
`bun run db:check`. If migrations are pending, run `bun run db:migrate` to
apply them in order without resetting the database.

## Verification

After switching branches or integrating migrations, run `bun run verify:local`.
It installs dependencies from the frozen lockfile, checks local migrations
and verifies that the required RPCs are available to each role. It signs in
a temporary local user through the app’s Supabase server client, reads that
user’s profile and removes the account. No running Next.js server is required.

```bash
bun run typecheck
bun run lint
bun run build
bun run test:unit
bun run test:integration
bun run test:e2e
```

Use `bun run verify:isolated` while a development server is running. It copies
the working tree (including uncommitted edits, non-ignored new files and
`.env.local`) into a temporary directory, installs locked dependencies and
checks local Supabase. It runs integration tests, development browser tests,
the production build, then desktop and responsive production tests. The copy
is removed on exit. The local Supabase database and Storage are **shared**.
Keep ports 3827 and 3100 free or set `PLAYWRIGHT_PORT` to change 3100.

Playwright starts a local mock Gemini server on the app port plus 10000
(default 13100). Magic Link tests use Mailpit on port 54324 by default and
read `SUPABASE_LOCAL_SMTP_PORT` from the environment or `supabase/.env`.
If you change `PLAYWRIGHT_PORT`, allow the new origin's `/auth/callback**`
in your local Supabase redirect URLs before running the Magic Link tests.

For a focused run, name one suite and pass its test runner arguments.

```bash
bun run verify:isolated integration tests/integration/guests.test.ts
bun run verify:isolated dev e2e/guests.spec.ts
bun run verify:isolated desktop e2e/guests.spec.ts
bun run verify:isolated mobile --grep 'guest filters'
```

Desktop and mobile selections each build once. A full run continues after
individual suite failures. If the build fails, both production suites are
marked skipped. Any failed check makes the run exit nonzero.

Look in `isolated-reports/<run>/summary.txt` for the result of each check.
Failed browser tests retain screenshots, Playwright error contexts and
`browser-diagnostics.json` under their suite name. The JSON includes only
known request path segments. Inspect screenshots and error contexts for
sensitive data before sharing.

CI runs both production suites against local Supabase and mock Gemini on
pull requests and pushes to main. Failed runs retain browser diagnostics
for seven days. Run the development suite locally for Next.js development
and instant navigation diagnostics.

`bun run audit:changed` defaults to `origin/main`, falling back to local
`main`. Use `--base <ref>` for another comparison. CI supplies the pull
request base or previous push SHA. Staged audits compare to `HEAD`.

## Production provisioning and verification

Run the guided production provisioning wizard
[`scripts/provision-production.sh`](scripts/provision-production.sh) to walk
through all five launch stages (secret generation, Supabase Cloud setup,
Upstash Redis and Paid-Tier Gemini, Vercel deployment, and final verification).
The script saves progress outside Git and supports `--stage <1-5>`,
`--from-stage <1-5>`, and `--reset`.

Production-only SQL helpers live outside `supabase/schemas/` so local
migrations stay zero-drift:

- [`supabase/deploy/pg-cron-sweepers.sql`](supabase/deploy/pg-cron-sweepers.sql)
  schedules the 5-minute media cleanup and stale AI generation reclamation jobs.
- [`supabase/deploy/bootstrap-saas-admin.sql`](supabase/deploy/bootstrap-saas-admin.sql)
  grants `raw_app_meta_data.is_saas_admin = true` to the founder account after
  first Magic Link sign-in.

Validate production configuration and live launch invariants with:

```bash
bun run verify:env
bun run verify:production --base-url https://your-domain.example
```

## Scheduled media cleanup

Set a random 32-byte hex token as the server's `MEDIA_SWEEP_SECRET` and
store the same value in Supabase Vault under `media_sweep_secret`. Store
the full production HTTPS URL ending in `/api/media/sweep` in Vault under
`media_sweep_url`. Keep the token out of client configuration and SQL history.

After deploying the migrations and application, run
[`supabase/deploy/media.sql`](supabase/deploy/media.sql) as Postgres in
the target project. Re-running it updates the same five-minute cron job.
The job expires pending reservations older than 15 minutes and requests
Storage cleanup in batches of up to 500 objects. Deletion commits the
reference changes and releases quota before removing the file. If cleanup
is interrupted, the expired asset remains eligible on the next run. The
original URL may still work until cleanup succeeds. The sweep removes expired
rows after verifying the final object is gone. If the file was already missing,
the row becomes eligible once it is a day old to allow for late uploads.
A failed upload confirmation can mean the response was lost after commit.
The sweep removes unconfirmed files only after their reservations expire. Check
`cron.job_run_details` and the HTTP status in `net._http_response` separately. The endpoint returns 204 on success.

## AI Design Canvas

Set the server-only `GOOGLE_GENERATIVE_AI_API_KEY` for a paid-tier project.
`GOOGLE_GENERATIVE_AI_MODEL` and `GOOGLE_GENERATIVE_AI_FALLBACK_MODEL` select
the CSS and art direction models. Gemini 2.5 Flash interprets the brief and
private images first. After palette repair, Gemini 2.5 Pro writes scoped CSS.
Both stages and one optional validation retry share a single reservation.
For local tests, point `GOOGLE_GENERATIVE_AI_BASE_URL` at a mock server
including its API version path and use a dummy key. The automated suites
supply their own mocks.

Run `bun run eval:ai-canvas` to check all five pages at both viewport sizes
offline. The Gemini double exercises an Indonesian batik reference, an English
editorial revision and a repair after unsafe instructions. To include the four
paid briefs, pass `--live` or set `EVAL_AI_CANVAS_LIVE=1`. This can incur
charges for up to eight Gemini requests including retries.
The estimates use a fixed budget of USD 1.25 input and 10 output per million
tokens for Pro and USD 0.30 input and 2.50 output for Flash, even with custom
model IDs. Actual billing can vary.
