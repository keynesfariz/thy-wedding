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

## Verification

```bash
bun run typecheck
bun run lint
bun run build
bun run test:unit
bun run test:integration
bun run test:e2e
```
