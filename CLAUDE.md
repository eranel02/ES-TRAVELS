# ES TRAVELS — instructions for coding agents

Read `AGENTS.md` (Next.js 16 notes) and `docs/ARCHITECTURE.md` first.
Communicate with the product owner in **Hebrew**.

## Non-negotiables
- The database is the security boundary. Every tenant table: `agency_id not null`,
  `unique (agency_id, id)`, composite FKs to parents, RLS enabled, policies via
  `private.is_member()` / `private.has_permission()`. Never use the service-role key in app code.
- Every new table ships with negative tests in `tests/db` (other tenant denied; missing permission denied).
- Never fake functionality: no mock data in UI, no simulated integrations; unbuilt
  modules show the honest placeholder (`src/components/modules/planned-module.tsx`).
- Never expose internal costs/profit/supplier commissions to customers — use explicit server-side projections.
- Money: SQL `numeric`, TS `decimal.js` (`src/lib/money.ts`). No floats.
- No UI text in components: add keys to **both** `messages/he.json` and `messages/en.json`
  (no dots in keys; ICU for plurals; rich tags for embedded LTR values).
- RTL: logical utilities only (`ms/me/ps/pe/start/end/text-start/text-end`);
  emails/phones/codes/numbers `dir="ltr"` or `<bdi>`; numbers `tabular-nums`.
- Forms: Zod schema in `src/lib/validation`, Server Action validates again, errors are translation keys.
- Permissions: add to migration + `src/lib/auth/permissions.ts` + messages (tests enforce parity).
- Migrations are append-only (`supabase/migrations/<timestamp>_<name>.sql`); never edit an applied one.
- Do not run destructive DB commands, deploy, or add paid services without explicit approval.

## Commands
- `npm run dev` · `npm run build` · `npm run typecheck` · `npm run lint`
- `npm run test:unit` · `TEST_DATABASE_URL=… npm run test:db` · `npm run test:e2e` (needs `npm run db:start`)
- `npm run seed:dev` (local Supabase only)

## Definition of done
Functional UI, persisted data, server validation, authorization + tenant isolation (DB),
loading/empty/error states, he+en, RTL+LTR, mobile, tests executed (or blocker documented),
`docs/IMPLEMENTATION_STATUS.md` updated. Never mark incomplete work as done.
