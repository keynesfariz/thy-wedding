<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---

<!-- fallow:setup-hooks:start -->

## Fallow checks

Use fallow for code-quality, cleanup, and setup tasks in this repository. Fallow checks the changed code before each `git commit` and `git push`. In Claude Code and Codex, a PreToolUse hook from `fallow agent install` runs this check and blocks the command when the verdict is `fail`. When no hook runs the gate, run `fallow audit --format json --quiet --explain --gate-marker agent` before each commit and push. If the verdict is `fail`, fix the reported findings before you try again. A JSON runtime error such as `{ "error": true, ... }` does not block, unless `FALLOW_GATE_STRICT=1` is set.

Audit defaults to `gate=new-only`: only findings introduced by the current changeset affect the verdict. Inherited findings on touched files are reported under `attribution` and annotated with `introduced: false`, but do not block the commit. Set `audit.gate` to `"all"` in the fallow config file to gate every finding in changed files.

The `fallow` skill has the task map and the rules for edits, cleanup, and complexity findings. `fallow agent install` writes that skill. Without skills, read the same task map from `fallow schema` (`task_matrix`).
<!-- fallow:setup-hooks:end -->

Use the repository-installed Fallow binary for the commands above. Run the manual gate with `bun run audit:changed --gate-marker agent`. This repository overrides the default with `audit.gate = "all"` and `audit.failOnWarnings = true`. Inherited findings and warnings count toward the audit gate in changed files. CI also runs `bun run audit:full` across the repository.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

## Agent skills

### Issue tracker

Issues and specs are tracked in GitHub Issues (`keynesfariz/thy-wedding`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` and `docs/adr/` at the repo root). See `docs/agents/domain.md`.

- For public Guest routes or Design Version CSS, read [ADR 0002](docs/adr/0002-zero-pii-anon-rls-and-server-mediated-uploads.md) before choosing how to access the database.
- For invitation rendering, personalization, Guest mutations or cache invalidation, read [ADR 0003](docs/adr/0003-nextjs-cache-components-ppr-and-tag-revalidation.md).
- For parallel worktrees, database migrations or an active development server, read [README verification](README.md#verification). Use `bun run verify:isolated` when a server owns the Next.js build directory. Supabase and Storage remain shared.

## Implementation and regression checks

- For SaaS UI, read the `shadcn` and `ui-sdk` skills. Reuse existing components and tokens. For agent interaction tests, use [the control helper](tests/unit/agent-controls.ts). Prettier owns Tailwind class order.
- For auth changes, verify access at the server and database boundaries. Exercise signed-out, authorized and unauthorized requests directly, including cross-account access where relevant.
- Reproduce bugs with a failing regression test and confirm the fix passes. Before refactoring for Fallow, run tests covering the affected behavior, adding coverage for missing branches. Simplify decisions or remove duplication. Avoid moving branches into single-use helpers just to lower a score. Rerun the same tests after refactoring.
- Run `bun run audit:health` before committing and again after the commit, before pushing. Resolve every refactoring target, keep cyclomatic and cognitive complexity at most 10 per unit and functions at most 400 lines. Fallow uses Git history for coupling, so recheck after merging. Preserve independent behavioral tests and fix the underlying design without suppressions.
- For UI and routing changes, run `bun run test:e2e:dev` with local Supabase, then `bun run build`, `bun run test:e2e` and `bun run test:e2e:mobile`. Check the changed flow at desktop and mobile widths, including overflow and control accessibility.
- For database, migration, RPC, view or RLS changes, run `supabase db schema declarative sync --exit-code`, `supabase db diff --agent no`, `bun run test:db` (`supabase test db`) and `supabase db advisors --type security --fail-on warn` against local Supabase before pushing.

### Multi-agent verification

- Assign one integration agent to coordinate shared Supabase, migrations and test ports. Schedule runs that compete for the same database, port or Next.js build directory separately.
- Each implementer runs ticket-specific tests and all mandatory pre-commit and Fallow checks in their worktree. Hand off the commit SHA, test results and any outstanding checks.
- The integration agent runs the full cross-ticket checks on the merged branch, including the UI and routing sequence above when applicable. Reuse those results for the same revision. Rerun affected checks after fixes or further merges.

## Mandatory pre-commit checks

Every agent, including implementation subagents working in isolated Git worktrees, must follow this workflow before committing.

1. Stage only files belonging to the current implementation.
2. Run `bun run precommit`.
3. Resolve ESLint warnings and errors and Fallow gate failures. Rerun `bun run precommit` until it passes.
4. Review `git diff --cached` after automatic fixes for scope and behavior changes.
5. Run relevant tests again if automatic fixes changed behavior.
6. Commit only after all checks pass.

Never bypass Git hooks with `--no-verify`.
Never disable quality gates to make a commit pass.
Never format unrelated files.

## Pull request evidence

After the final push, match the PR head SHA to the intended commit. Record test commands, outcomes, skipped checks and relevant screenshots in the PR. Verify CI on that SHA before reporting green. Refresh the evidence after each additional push.
