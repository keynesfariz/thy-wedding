# Coding Standards

Review-time standards for judgement calls not enforced by ESLint, Prettier, or Fallow.

## SaaS UI & Layout Parity

- **Shared shell rhythm:** `app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/` (including `media/`) and `app/(saas)/(admin)/` compose `SaasShell` (`components/saas-shell.tsx`), `SidebarNav` / `ShellBreadcrumb` (`components/saas-shell-nav.tsx`), and `PageHeader` (`components/saas-page-header.tsx`).
- **Design system tokens:** Use semantic tokens from `app/globals.css` and standard Tailwind scale utilities (`text-sm`, `text-xs`, `gap-4`, etc.).
- **Shared primitives first:** Install and compose shadcn primitives (`bunx shadcn@latest add <name>`) for stateful overlays and menus (`DropdownMenu`, `Tooltip`, `Tabs`, `Dialog`, `Sheet`) instead of hand-rolling keyboard/dismissal behavior on `Collapsible`.
- **Container-aware layouts:** Before placing an existing workspace component inside a narrower column or rail, inspect its internal grid/breakpoint classes to prevent squeezed multi-column layouts.
