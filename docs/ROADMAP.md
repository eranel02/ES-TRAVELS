# Roadmap

Each phase ends with: migrations + RLS + negative tests, UI in he/en,
docs updated, `typecheck`, `lint`, unit, DB and E2E tests run.

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Architecture, data model, permissions, design system, roadmap | ✅ Done |
| 1 | Foundation: auth, agencies, memberships, permissions, invitations, i18n, shell, settings, team, audit, tests | ✅ Done (see IMPLEMENTATION_STATUS for gaps) |
| 2 | CRM: customers, passengers (encrypted passport data), leads + kanban (dnd-kit), configurable stages, travel cases, Customer 360, global search (pg_trgm), activity timeline, duplicate detection & merge, follow-up tasks | Next |
| 3 | Quotation builder: components per type, alternatives, add-ons, pricing engine (SQL), versions, autosave with optimistic locking, templates, public quotation page (server projection), PDF (he/en), approval with idempotency | Planned |
| 4 | Bookings (from approval snapshot, per-component confirmation, checklists), suppliers & product library, receivables/payments/allocations, payables, expenses, refunds, adjustments, commissions, financial reports + CSV | Planned |
| 5 | Itinerary builder (days/activities, timezone-aware, idempotent imports, conflicts), customer portal (grants, share links), private storage + signed URLs + scanning workflow, messaging, change requests | Planned |
| 6 | Dashboard analytics (Recharts), calendar, tasks + recurring, notification center (idempotent jobs), WhatsApp click-to-chat + templates, AI abstraction (extraction with review, drafts, read-only business Q&A) behind feature flags | Planned |
| 7 | Production readiness: security review, CSP nonces, rate limiting, MFA, performance, a11y audit, cross-browser/mobile, backup & restore drill, deployment checklist | Planned |
| 8 | SaaS: subscriptions, entitlements enforcement, self-service onboarding, platform admin, usage limits, white-label & custom domains, optional billing, verified supplier integrations | Planned |
