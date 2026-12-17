# Deployment

Not deployed yet. Nothing in this repository deploys automatically, and no
paid service is provisioned. Steps below are the intended path.

## 1. Supabase project
1. Create a project (region close to users, e.g. `eu-central-1`).
2. Apply migrations: `npx supabase link --project-ref <ref>` then `npx supabase db push`.
3. Auth settings: Site URL = production URL; redirect URLs include
   `https://<domain>/auth/confirm`; **email confirmations on**; minimum
   password length 10; enable leaked-password protection.
4. Email: configure a real SMTP provider; customize templates (he/en). The
   confirmation template must link to
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next={{ .RedirectTo }}`
   (or keep the default PKCE link — `/auth/confirm` supports both).
5. Enable Point-in-Time Recovery (paid plan) and daily backups.
6. Do **not** run `scripts/seed-dev.mjs` against this project.

## 2. Vercel (or any Node host)
Environment variables (Production + Preview):
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
`NEXT_PUBLIC_SITE_URL`. No other secrets are needed in Phase 1.
Build: `npm run build`. Node 20+.

## 3. Production checklist (must be green before real customer data)
- [ ] All items in `SECURITY.md → Required before production`
- [ ] Separate Supabase projects for staging and production
- [ ] Backups verified by a restore drill into staging (documented date)
- [ ] Monitoring & alerting with PII scrubbing
- [ ] Legal: privacy policy, terms, data processing agreements, retention policy
- [ ] Load test of list pages with realistic data volumes

## Backup & recovery (procedure draft)
* RPO target 5 min (PITR), RTO target 4 h.
* Restore: Supabase dashboard → Database → Backups → PITR to timestamp into a
  new project → verify → switch `NEXT_PUBLIC_SUPABASE_URL` → re-run smoke E2E.
* Storage objects (Phase 5) need their own backup job (bucket sync).
