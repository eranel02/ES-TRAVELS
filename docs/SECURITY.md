# Security & privacy

This document records the security controls that exist **now** and those that
are still required before production. Technical controls alone do not make the
product compliant with any regulation (e.g. Israel's Privacy Protection Law and
its 2017 data-security regulations, GDPR for EU customers); legal review is
required before launch.

## Implemented (Phase 1)

| Control | Implementation |
| --- | --- |
| Tenant isolation | `agency_id` on every tenant table, RLS policies via `private.is_member/has_permission`, composite FKs preventing cross-tenant references, 404 for foreign agency slugs |
| Server-side authorization | `requirePermission()` in Server Actions + RLS + SECURITY DEFINER RPCs re-checking permissions |
| Least privilege grants | `anon` has no table privileges; `authenticated` gets only needed verbs; column-level UPDATE grants on `profiles`, `agencies`, `agency_memberships`, `invitations` |
| Privilege escalation | Triggers: owner-only owner management, last-owner protection, no self-modification, role-subset rule, immutable system roles |
| Invitations | 256-bit random token, only SHA-256 stored, email-bound, single use, 7-day expiry, revocable, audit without hash |
| Audit log | Append-only via triggers on agencies, settings, memberships, roles, role permissions, overrides, invitations, entitlements |
| Session management | Supabase Auth cookies via `@supabase/ssr`; JWT verified with `getClaims()`; refreshed in `src/proxy.ts`; sign-out is a Server Action (POST-only) |
| Email verification & password reset | Supabase Auth (`/auth/confirm` handles token_hash and PKCE code); reset form does not reveal whether an email exists |
| Open redirect | `safeNextPath()` only allows same-origin relative paths (unit tested) |
| Input validation | Zod on every Server Action; DB check constraints as the second layer |
| XSS | React escaping; no `dangerouslySetInnerHTML`; user-provided colors validated as `#RRGGBB` before use in `style` |
| CSRF | Server Actions are POST with Origin checks (Next.js); cookies `SameSite=Lax`; sign-out POST |
| Headers | `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, HSTS, Referrer-Policy, Permissions-Policy, COOP, `poweredByHeader: false` |
| Secrets | No secrets in repo; `.env.example` only; service-role key not used by the app and never `NEXT_PUBLIC_` |
| Abuse limits | Max 5 agencies created per user; plan `max_members`; Supabase Auth built-in rate limits on auth endpoints |

## `app.bypass_guards`

Guard triggers can be bypassed only by trusted SECURITY DEFINER functions that
set the transaction-local GUC `app.bypass_guards`. PostgREST does not expose
`set_config`, so API clients cannot set it. Any new code path that sets it
must be reviewed as security-sensitive.

## Required before production (open items)

1. **Nonce-based Content-Security-Policy** for scripts/styles (Next.js proxy nonce pattern).
2. **Application rate limiting** for Server Actions that send email or create
   invitations (e.g. Upstash/Redis or Postgres token bucket).
3. **SMTP provider** configured in Supabase (default Supabase SMTP is for testing only) and custom email templates in Hebrew/English.
4. **MFA** (Supabase TOTP) — at least enforced for owners and finance users.
5. **Passport data encryption** (Supabase Vault / pgsodium) and masked views (Phase 2).
6. **Storage**: private buckets, storage RLS, signed URLs ≤ 60 s, MIME/size validation, malware scanning + quarantine before documents become visible (Phase 5).
7. **Retention & deletion jobs**, data-subject export/delete procedure.
8. **Backups**: enable Supabase PITR; document and rehearse restore (see DEPLOYMENT.md).
9. **Monitoring**: error tracking that scrubs PII; alerting on auth anomalies.
10. **AI data handling**: DPA with provider; no passport data to AI; prompt-injection defenses for imported supplier text (Phase 6).
11. Penetration test and privacy review by qualified professionals.

## Reporting

Security issues: contact the repository owner privately; do not open public issues.
