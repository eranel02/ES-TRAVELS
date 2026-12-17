# Architecture

Status: Phase 0 (planning) complete, Phase 1 (foundation) implemented. See
`IMPLEMENTATION_STATUS.md` for what is actually built.

## 1. System overview

```
Browser (React 19, RSC payloads)
   │  HTTPS, Supabase session cookies (httpOnly, SameSite=Lax)
   ▼
Next.js 16 App Router (Vercel-compatible, Node runtime)
   ├─ src/proxy.ts ............ refresh session cookie, optimistic redirect only
   ├─ Server Components ....... read via Supabase client carrying the USER's JWT
   ├─ Server Actions .......... Zod validation → permission guard → RPC / table write
   └─ Route handlers .......... /auth/confirm (sign-out is a Server Action)
   │
   ▼  PostgREST / GoTrue (Supabase)
PostgreSQL
   ├─ RLS on every public table (tenant isolation + permission checks)
   ├─ schema private: SECURITY DEFINER helpers (is_member, has_permission, …)
   ├─ SECURITY DEFINER RPCs for multi-step operations (create_agency, …)
   └─ triggers: guards (owner protection, role escalation) + append-only audit
```

Key principle: **the database is the security boundary.** The application
layer checks permissions too (for UX and early failure), but every query runs
with the end user's JWT, so a bug in a Server Action cannot read or write
another tenant's data. The Supabase service-role key is not used by the app.

## 2. Repository layout

```
messages/{he,en}.json        all UI strings (next-intl, ICU)
src/app/                     routes
  (auth)/                    login, signup, forgot/reset password
  auth/confirm               email-link handler (verification, recovery)
  onboarding/                create an agency workspace
  invite/[token]/            accept a team invitation
  a/[agency]/                tenant-scoped app (slug in URL)
    page.tsx                 dashboard
    team/, settings/         Phase 1 modules
    [section]/               honest "not built yet" page for planned modules
  setup/                     shown when Supabase env vars are missing
src/components/ui/           design-system primitives (shadcn-style, Radix)
src/components/shell/        sidebar, top bar, switchers
src/lib/
  auth/permissions.ts        permission catalog (mirrors DB) + pure resolver
  auth/context.ts            getCurrentUser / getAgencyContext / requirePermission
  actions/*.ts               Server Actions ("use server")
  supabase/{server,client,proxy}.ts
  validation/schemas.ts      shared Zod schemas (errors are translation keys)
  money.ts, phone.ts         decimal-safe money, phone normalization
  nav.ts                     navigation model (permission + phase aware)
supabase/migrations/         version-controlled SQL migrations
supabase/tests/              Supabase stub used ONLY by the DB test harness
tests/unit, tests/db, e2e/   Vitest unit, Vitest+Postgres RLS, Playwright
```

## 3. Tenancy model

* A tenant is an **agency** (`public.agencies`). Every tenant-owned row has
  `agency_id uuid not null` with an FK to `agencies`.
* Users belong to agencies through `agency_memberships` (one row per
  agency/user, with a role). A user may belong to several agencies; the
  active agency is the URL slug (`/a/[agency]/…`).
* Cross-tenant references are made impossible with **composite foreign keys**
  (e.g. `(agency_id, role_id) → roles(agency_id, id)`), not only with RLS.
  Every future child table follows the same pattern:
  `foreign key (agency_id, customer_id) references customers (agency_id, id)`.
* Non-members get a 404 for an agency slug (no existence leak).
* Customers (portal users, Phase 5) will NOT be agency members. They get
  explicit, revocable `customer_portal_access_grants` scoped to specific
  records, evaluated by separate RLS policies.

## 4. Authorization model

See `PERMISSIONS.md`. Summary: fine-grained permission keys; roles are sets of
permissions copied from templates into each agency; per-member overrides
grant/revoke individual keys; `owner` implicitly holds everything. Enforced in
Postgres by `private.has_permission(agency_id, key)` inside RLS policies.

## 5. Request flow (example: invite a member)

1. `InviteForm` (client) submits FormData to `inviteMember(slug, …)`.
2. Server Action validates with `inviteSchema` (Zod) → field errors are
   translation keys.
3. `requirePermission(slug, "team.manage")` resolves agency + permissions via
   RLS-scoped queries; throws `ForbiddenError` otherwise.
4. RPC `create_invitation` re-checks the permission in SQL, enforces plan
   limits, generates a 256-bit token, stores only its SHA-256 hash, and the
   `guard_invitations` trigger blocks inviting roles above the caller.
5. Audit trigger records the insert (without the hash).
6. The raw link is shown once to the inviter (no email provider configured).

## 6. Internationalization

`next-intl` without locale-prefixed URLs. Locale = `NEXT_LOCALE` cookie, kept
in sync with `profiles.locale`. `<html lang dir>` is set per request. Hebrew is
the default. Rationale in `DECISIONS.md` (ADR-004). Numbers, emails, phone
numbers and codes are rendered with `dir="ltr"` / `<bdi>` and `tabular-nums`.

## 7. Module dependency graph (planned)

```
Foundation (agencies, auth, permissions, i18n, audit)
  └─ CRM: customers, passengers, leads, travel cases, tags, activity
       ├─ Suppliers & product library
       ├─ Quotations (versions, alternatives, components, approvals)
       │    └─ Bookings (snapshot of approved version, components, passengers)
       │         ├─ Finance (receivables, payments, allocations, payables, refunds, commissions)
       │         ├─ Itineraries (days, activities, imports from booking components)
       │         └─ Documents (private storage, signed URLs)
       ├─ Tasks, calendar, notifications
       └─ Customer portal (grants, share links, messaging)
AI assistant and integrations sit on top, behind provider interfaces and
feature flags; no core workflow depends on them.
```

## 8. Technical risks

| Risk | Mitigation |
| --- | --- |
| RLS mistakes leak tenant data | DB test suite runs real RLS with role switching; every new table must ship with negative tests; catalog test asserts RLS is enabled on all public tables |
| SECURITY DEFINER functions bypass RLS | Kept in `private` schema (not exposed by PostgREST), `search_path=''`, explicit `auth.uid()` checks, grants revoked from `public`/`anon` |
| Floating-point money | `numeric` in SQL; `decimal.js` in TS; unit tests on margin vs. markup, rounding, installments |
| Quotation/booking concurrency | Planned: optimistic locking (`version` column), idempotency keys on approve/convert |
| PDF with mixed Hebrew/English | Planned spike in Phase 3 (headless Chromium render of the public quotation page) |
| Next.js 16 API changes | Bundled docs in `node_modules/next/dist/docs` are the reference (see AGENTS.md) |
| Email delivery not configured | Invitation link shown once in UI; Supabase SMTP must be configured before production |
