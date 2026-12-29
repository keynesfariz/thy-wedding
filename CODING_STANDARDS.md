# Coding Standards

Review-time standards for judgement calls not enforced by ESLint, Prettier, or Fallow.

## SaaS UI & Layout Parity

- **Shared shell rhythm:** `app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/` (including `media/`) and `app/(saas)/(admin)/` compose `SaasShell` (`components/saas-shell.tsx`), `SidebarNav` / `ShellBreadcrumb` (`components/saas-shell-nav.tsx`), and `PageHeader` (`components/saas-page-header.tsx`).
- **Design system tokens:** Use semantic tokens from `app/globals.css` and standard Tailwind scale utilities (`text-sm`, `text-xs`, `gap-4`, etc.).
- **Shared primitives first:** Install and compose shadcn primitives (`bunx shadcn@latest add <name>`) for stateful overlays and menus (`DropdownMenu`, `Tooltip`, `Tabs`, `Dialog`, `Sheet`) instead of hand-rolling keyboard/dismissal behavior on `Collapsible`.
- **Container-aware layouts:** Before placing an existing workspace component inside a narrower column or rail, inspect its internal grid/breakpoint classes to prevent squeezed multi-column layouts.

## Public Invitation & PPR

- **Keep animated shells outside `<Suspense>`:** On `/wedding/[slug]` routes under Cache Components PPR, never wrap `InvitationPageBody`, `PageHero`, or `<MotionReveal>` wrappers inside `<Suspense>`. Memoize request-time personalization with `React.cache` and suspend only the personalized leaf slots so prefetched static shells do not unmount and replay entrance animations when dynamic data streams in.

## URL-backed filters

- Derive parser choices, menu options and filter types from one definition. Validate dynamic choices against the current Wedding.
- Pick a reset value outside the domain of valid data. For example, omitting `group` clears the filter while `?group=all` may identify a real group.
- Check a shared link, reload, invalid values and independent clearing. Preserve unrelated parameters and verify which records remain visible.
- Review which values belong in a shareable URL. Names and phone numbers can appear in browser history, copied links and request logs. Keep credentials and RSVP Tokens out of filter parameters.
