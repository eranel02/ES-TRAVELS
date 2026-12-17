# Testing

Never report a suite as passing unless it was executed. Record results in
`IMPLEMENTATION_STATUS.md`.

| Suite | Command | Needs | Covers |
| --- | --- | --- | --- |
| Type check | `npm run typecheck` | — | whole repo |
| Lint | `npm run lint` | — | ESLint (Next + React Compiler rules) |
| Unit | `npm run test:unit` | — | money (margin vs markup, rounding, FX snapshots, installments), phone normalization, permission resolver, validation schemas, open-redirect guard, translation parity |
| DB / RLS | `TEST_DATABASE_URL=… npm run test:db` | a disposable PostgreSQL 15+ server (superuser) | migrations apply cleanly; tenant isolation; anon access; privilege escalation guards; invitations; audit log; catalog parity; RLS enabled on every table |
| E2E | `npm run test:e2e` | local Supabase (`npm run db:start`) + `.env.local` | onboarding with real email verification (Mailpit), settings, invitations, agent permissions, single-use invites, cross-tenant 404, he/en + RTL/LTR, honest placeholders, sign-out, mobile layout |

## DB tests

`tests/db/helpers.ts` creates a random database per suite, applies
`supabase/tests/supabase_stub.sql` (roles `anon`/`authenticated`/`service_role`,
`auth.users`, `auth.uid()` reading `request.jwt.claims`) and then every
migration. Queries run inside a transaction after `set local role
authenticated` with the JWT claims GUC — exactly like PostgREST. Suites are
skipped when `TEST_DATABASE_URL` is unset (so CI must set it).

Quick local server without Docker:
```bash
initdb -D /tmp/pg -U postgres --auth=trust && pg_ctl -D /tmp/pg -o "-p 54329 -k /tmp" start
TEST_DATABASE_URL="postgres://postgres@localhost:54329/postgres?host=/tmp" npm run test:db
```
Or use the local Supabase database: `postgres://postgres:postgres@127.0.0.1:54322/postgres`
(the suite creates/drops its own databases).

**Rule:** every new tenant table ships with negative tests in `tests/db`
(other agency cannot select/insert/update/delete; missing permission is denied).

## E2E

```bash
npm run db:start            # Docker; prints keys
cp .env.example .env.local  # put the printed URL + publishable key
npm run test:e2e            # starts `next dev` automatically
```
If the pinned Playwright browser is not installed but another Chromium is,
set `PW_CHROMIUM_PATH=/path/to/chromium`.

## Last recorded run
See `IMPLEMENTATION_STATUS.md → Test results`.
