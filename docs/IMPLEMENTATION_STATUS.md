# Implementation status

_Last updated: 2026-12-17 — end of Phase 0 + Phase 1._

## Completed

### Phase 0 — architecture & planning
- Architecture, tenancy & authorization model (`ARCHITECTURE.md`, `PERMISSIONS.md`)
- Full data model for all phases (`DATABASE_SCHEMA.md`; Phase 1 tables migrated)
- Design system (`DESIGN_SYSTEM.md`), ADRs (`DECISIONS.md`), roadmap (`ROADMAP.md`)

### Phase 1 — foundation (all items below are functional, persisted and tested)
- Supabase integration (`@supabase/ssr`, session refresh in `src/proxy.ts`, JWT verified with `getClaims()`)
- Auth: sign up with **email verification**, login, logout, forgot/reset password, `/auth/confirm` (token_hash + PKCE), open-redirect protection, setup screen when unconfigured
- Agency workspaces: onboarding (`create_agency` RPC), multi-agency switcher, slug URLs, 404 for non-members
- Memberships & invitations: email-bound, hashed, single-use, expiring, revocable; role change; suspend/activate
- Authorization: 25 permissions, 4 system roles copied per agency, custom roles & per-member overrides (DB level), escalation guards, last-owner protection
- Agency settings: details, branding colors (with preview), currency, timezone, default language — validated client+server, read-only for users without permission
- Audit log (append-only, trigger-based) for agencies, settings, memberships, roles, permissions, overrides, invitations, entitlements
- SaaS readiness tables: `subscription_entitlements` (plan, status, trial, member limit enforced on invite), `feature_flags`, `platform_admins`
- i18n: Hebrew (default) + English, cookie + profile persisted, RTL/LTR switching, ICU plurals, rich text, all UI strings in `messages/`
- App shell: collapsible sidebar with collapsible groups (state in cookie), mobile drawer, top bar, quick-create menu (entries disabled with phase label), theme (light/dark), account menu
- Dashboard: real counts only (members, pending invites, permissions), setup checklist from real data, roadmap; no invented metrics
- Planned modules: each has a route with an honest "not built yet (Phase N)" page; permission-gated
- Security headers, `.env.example`, dev-only seed script with remote guard
- Tests (see below)

## In progress
- Nothing partially implemented is merged.

## Pending (next phases)
See `ROADMAP.md`. Phase 2 (CRM) is next.

## Known issues / limitations
- Invitation **emails are not sent**: the link is shown once to the inviter to copy (no email provider configured). Supabase Auth emails (verification/reset) do work through the configured SMTP (Mailpit locally).
- Global search input is visible but disabled until Phase 2 (labeled).
- Custom roles and per-member overrides are supported by the database but have **no UI yet** (team page shows the built-in role matrix only).
- Agency logo upload not implemented (needs Storage, Phase 5); `logo_path` column exists.
- Platform admin UI not implemented (Phase 8); table + RLS exist.
- Profile page (edit own name/phone) not implemented; name comes from signup.
- Dates on server components are formatted with the server timezone; per-agency timezone formatting arrives with date-heavy modules (Phase 2+).

## Technical debt
- No nonce-based CSP yet (basic headers only).
- No application-level rate limiting (Supabase Auth limits only).
- TanStack Query / Table, dnd-kit, Recharts, React Hook Form are not installed yet — added in the phases that need them to avoid unused dependencies.
- `supabase/config.jsonc` is tuned for local development (email confirmations on, password ≥ 10); production auth settings are configured in the dashboard.

## Required credentials / configuration
| Item | Needed for | Status |
| --- | --- | --- |
| Supabase project URL + publishable key | running the app | **Not provided** — local stack used for development/tests |
| Production SMTP (in Supabase) | real verification/reset emails | Not configured |
| AI provider key | Phase 6 AI features | Not needed yet |
| WhatsApp Business / email provider | future integrations | Not needed (click-to-chat in Phase 6 needs none) |

## Test results (executed 2026-12-17 in the development container)
| Suite | Result |
| --- | --- |
| `npm run typecheck` | ✅ pass |
| `npm run lint` | ✅ pass |
| Unit (`tests/unit`, 6 files) | ✅ 33 passed |
| DB/RLS on PostgreSQL 16 + stub | ✅ 24 passed |
| DB/RLS on the local Supabase Postgres | ✅ 24 passed |
| `npm run build` | ✅ success |
| E2E (Playwright, Chromium desktop + Pixel 7 emulation, real local Supabase + Mailpit) | ✅ 14 passed |

Not executed: other browsers (Firefox/WebKit), real devices, load tests.

## Next recommended tasks (Phase 2)
1. Migration: customers, passengers (encrypted passport fields + masked view), customer_passengers, tags, lead_stages (copied per agency), leads, lead_stage_history, travel_cases, customer_merges — with composite FKs and RLS (`view_all` vs assigned).
2. DB negative tests for each new table (cross-tenant, assigned-only, sensitive columns).
3. Customer list (server pagination, TanStack Table) + Customer 360 page.
4. Lead capture (quick form), Kanban with dnd-kit + list view, stage management UI.
5. Duplicate detection via normalized phone/email; merge flow with audit.
6. Global search (pg_trgm) enabling the top-bar search.
7. Enable quick-create for lead/customer; profile page.
