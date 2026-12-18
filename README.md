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
the row becomes eligible once it is a day old to allow for late uploads. Check
`cron.job_run_details` and the HTTP status in `net._http_response` separately. The endpoint returns 204 on success.
