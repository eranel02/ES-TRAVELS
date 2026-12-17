# Architecture decision records

Short ADRs. Newest last. Status: Accepted unless noted.

## ADR-001 — Stack as specified, on current versions
Next.js 16 (App Router, Turbopack), React 19, TypeScript strict, Tailwind v4,
Radix primitives in shadcn style, Supabase (Auth, Postgres, Storage later),
next-intl 4, Zod 4, Vitest 5, Playwright. `create-next-app@latest` produced
Next 16.5.3; its bundled docs (`node_modules/next/dist/docs`) are the
reference because APIs changed (e.g. `middleware` → `proxy.ts`, async
`cookies()`, typed `PageProps<"/route">`).

## ADR-002 — Database is the security boundary
Every request uses the end user's JWT; RLS + SECURITY DEFINER RPCs enforce
tenancy and permissions. The service-role key is not used by the app at all.
App-level checks exist for UX only. Rationale: a single missed check in a
Server Action must not leak data across agencies.

## ADR-003 — Fine-grained permissions, roles copied per agency
Permission keys + per-agency roles (copied from immutable templates) +
per-member overrides. Satisfies "configurable permissions rather than fixed
roles" while keeping default roles predictable. Owners have all permissions
implicitly so a misconfiguration cannot lock an agency out.

## ADR-004 — Locale via cookie, not URL prefix
The internal app is authenticated; locale is a user preference stored in a
cookie and `profiles.locale`. Shared links (invitations, later quotations)
work in either language. Public customer pages (Phase 3+) will use the
customer's preferred language from the record. Hebrew is the default.

## ADR-005 — Agency slug in the URL (`/a/[agency]/…`)
Makes the active tenant explicit, bookmarkable and safe with multiple tabs;
non-members get a 404. Custom domains (white-label) can later rewrite a host
to a slug in `proxy.ts`.

## ADR-006 — Server Actions + `useActionState` for forms
Progressive enhancement, server validation by default, no API layer to keep
in sync. Zod schemas are shared; error messages are translation keys.
React Hook Form will be used for large client-side editors (quotation and
itinerary builders) where instant feedback and field arrays matter.

## ADR-007 — Honest placeholders for planned modules
Navigation shows all modules from the spec with their phase. Each planned
module has its own static route rendering a "not built yet" page — never
mock data. Static routes (instead of a catch-all) give real 404s for unknown
paths. Quick-create entries are disabled with the phase label.

## ADR-008 — Tests against real Postgres and real Supabase
RLS tests run on a real PostgreSQL server with a minimal Supabase stub
(roles + `auth.uid()`), switching roles like PostgREST does. E2E tests run on
the real local Supabase stack (Auth + Mailpit) including email verification.
Mocks would not catch policy bugs.

## ADR-009 — Cache Components disabled for now
The scaffold enabled `cacheComponents`; it was removed because nearly every
page is per-user and per-tenant (cookies) and the feature requires Suspense
boundaries around all request-time data. Revisit for public quotation pages.

## ADR-010 — Sidebar & theme preferences in cookies
Server renders the correct collapsed state and theme on first paint (no
flash, no `setState` in effects).

## ADR-011 — Money with `numeric` + decimal.js
Authoritative calculations in SQL (`numeric`), previews in TS with
decimal.js using banker's rounding. Margin (profit/price) and markup
(profit/cost) are separate functions and labels.

## ADR-012 — Documentation language
UI is Hebrew-first. Engineering docs are in English so they serve as a
reference for any developer/agent; README is in Hebrew for the agency.
