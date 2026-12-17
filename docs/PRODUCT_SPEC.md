# ES TRAVELS — Product specification (condensed)

The full master specification was provided by the product owner on
2026-12-17. This file is the maintained, structured version; when in doubt,
the master specification wins. Sections mirror the original numbering.

## 1–3. Vision & principles
All-in-one operating system for travel agencies: leads → CRM → passengers →
quotations → bookings → suppliers → customer & supplier payments →
profitability → itineraries → documents → communication → team → customer
portal → analytics → AI → automation. Replace spreadsheets and scattered
messages; usable daily by non-technical agents. Initially for the ES TRAVELS
agency; architected as multi-tenant SaaS.

Principles: enter once, reuse everywhere · single source of truth per entity ·
interconnected modules · minimal clicks · never expose supplier costs/profit to
customers · every button does something real · never simulate integrations ·
no hardcoded business data · preserve history · multi-agency from day one ·
function over decoration · responsive + full RTL · reusable components ·
loading/success/empty/error states · prevent data loss (autosave, validation,
confirmations).

## 4. Stack
Next.js App Router, TS strict, React, Tailwind, shadcn/ui, Lucide, Postgres,
Supabase (Auth, Storage, RLS), RHF, Zod, TanStack Table/Query, dnd-kit,
Recharts, next-intl, Vitest, Playwright, Vercel-compatible. `.env.example`.

## 5. Multi-tenancy
Isolated agency workspaces with name, logo, brand colors, contacts, currency,
timezone, language, settings, team, customers, suppliers, templates, finance,
documents, customer-facing branding. `agency_id` on all tenant data, isolation
in app **and** DB (RLS incl. storage). Prepared for plans, entitlements, usage
limits, trials, onboarding, subscription status, platform admin, custom
domains, white-label. No live billing in MVP.

## 6. Auth & authorization
Email/password, reset, verification, invitations, secure sessions, protected
routes, future MFA. Roles: Platform Super Admin (no default access to customer
documents), Agency Owner, Agency Manager, Travel Agent, Finance User, Customer
(portal only). Configurable permissions; enforced on server and DB.

## 7. i18n
Hebrew (default) and English; full RTL/LTR; dynamic switching; localized
dates/numbers/currency; translated UI and validation; localized PDFs;
customer language preference; correct mixed-direction rendering of flight
numbers, emails, phones, amounts. No hardcoded UI text.

## 8–9. UI/UX & navigation
Premium, clean SaaS UI; navy primary, turquoise/blue accent, green/amber/red
statuses; light & dark; configurable per agency; collapsible sidebar with
collapsible groups + top bar. Sections: Dashboard, Leads, Customers,
Quotations, Bookings, Itineraries, Payments, Suppliers, Calendar, Tasks,
Documents, Messages, Reports, Templates, AI Assistant, Team, Settings. Global
quick-create (lead, customer, quotation, booking, itinerary, payment, task)
and permission-aware global search (names, phones, emails, booking refs,
quotation numbers, destinations, suppliers).

## 10. Dashboard
Role-aware metrics computed from authorized records (leads, customers,
quotations, bookings, departures, travelers abroad, balances, sales, expected
profit, expenses, conversion, agent performance, tasks), charts, pipeline,
travel calendar, activity, reminders, passport alerts, filters. Expected vs.
recorded cash clearly separated.

## 11. CRM
Separate Lead, Customer, Passenger, Trip/Travel case, Quotation, Booking.
Rich customer fields + Customer 360. Passenger legal/English names, DOB,
category, nationality, passport (restricted, masked), expiry, requirements,
relationship. Data minimization. Duplicate detection (normalized phone/email),
controlled merge with audit.

## 12. Leads
Sources (WhatsApp, phone, website, Instagram, Facebook, email, referral,
manual, configurable). Fast capture. Kanban (dnd) + list; default stages New
→ Contacted → Requirements → Preparing Quotation → Sent → Negotiation →
Awaiting Approval → Won/Lost/Archived; customizable; assignment, reminders,
history, lost reasons, time since last interaction; never silently overwrite
customers on conversion.

## 13. Quotation builder (core module)
Component types: flights (multi-segment), hotels, packages, cruises,
transfers, car rentals, attractions, tours, trains, baggage, insurance info,
services, free text, custom — each with typed fields, cost and price.
Creation: manual, AI extraction (always reviewed), future supplier APIs.
Editor: drag-and-drop, duplicate, alternatives, add-ons, discounts,
fixed/% markups, per person/room/group, multi-currency with snapshots,
cost/profit, terms, expiry, notes (customer vs internal), autosave, preview,
versions, templates, duplicate quotation. Statuses: Draft, Ready, Sent,
Viewed, Change Requested, Approved, Rejected, Expired, Converted, Cancelled.
Branded responsive customer page + PDF (he/en) with **server-side public
projection** (no costs/commissions/internal notes/margins). Approval records
exact version, alternative, add-ons, timestamp, terms; notifies agent; never
claims supplier confirmation; idempotent conversion.

## 14. Bookings
From approved quotation (snapshot) or manual; booking number, customer,
passengers, agent, destination, dates, components, supplier refs and
confirmations, statuses (Draft → Pending Supplier Confirmation → Partially
Confirmed → Confirmed → Ready for Departure → In Progress → Completed;
Cancellation Requested, Cancelled), per-component confirmation; no full
confirmation while required components pend; service-based checklists;
permissioned overrides with audit.

## 15. Finance (tracking only in MVP)
Receivables, customer payments, payables, supplier payments, expenses,
discounts, refunds, credits, commissions; deposits, partials, installments,
due dates, multiple payers & currencies, methods, references, receipts,
allocations, balances. No card data storage. Decimal-safe; revenue vs
expected profit vs gross profit vs cash in/out vs obligations; margin ≠
markup; FX originals + rate + date + converted, never retroactive;
adjustments/reversals with audit; no silent deletion; payments dashboard; CSV.

## 16. Itineraries
Multi-day, multi-destination, day-by-day, drag-and-drop, times & timezones,
locations, images, references, costs, transport, restaurants, attractions,
free time, notes, documents, navigation links; manual / AI draft / duplicate /
templates; import booking components idempotently; conflict detection;
overnight flights & TZ changes; map provider abstraction; no fabricated
facts; preview, PDF, publish to portal.

## 17. Customer portal
Mobile-first, branded, separate from the agency app; secure invitations;
revocable expiring share links; stronger auth for sensitive data. Welcome,
countdown, quotations (select/approve/request changes), trip overview,
flights/hotels/transfers/cruise, itinerary, documents, payments
(informational), contact agent, messaging, requested uploads incl. passport,
announcements. Agent preview without bypassing security.

## 18. Documents
Categories (passports, tickets, vouchers, confirmations, receipts, insurance,
itineraries, supplier docs, other); metadata, visibility, expiry, review
status; private buckets; short-lived signed URLs; server-side type/size
validation; scanning + quarantine; retention policies; no public passport
URLs; no passport data to AI without an authorized workflow; no sensitive
content in logs.

## 19. Communication
WhatsApp click-to-chat with editable prefilled messages (quotation link,
itinerary, payment reminder, pre-departure, document request, follow-up);
E.164 normalization; never claim delivery without a real integration;
distinguish generated / manually recorded / verified events; templates
he/en with variables; portal messaging with history, unread, attachments,
notifications; provider interfaces for WhatsApp Business API & email.

## 20. Suppliers
Categories, contacts, destinations, currency, payment/cancellation terms,
notes, bookings, financial history, balances, documents; reusable product
library; historical vs current verified prices.

## 21. Calendar & tasks
Departures, returns, check-ins/outs, payment and supplier dates, follow-ups,
tasks, document deadlines, check-in reminders; day/week/month; tasks with
priority, due, assignee, related records, status, reminders, recurrence; My /
Team views; notification center; idempotent reminder jobs.

## 22. Team
Invitations, roles, custom permissions, profiles, assignment, ownership,
activity, performance, conversion, commissions (fixed / % selling / % profit /
custom per booking, rule preserved per booking), targets, task stats;
permission-restricted.

## 23. Reports
Sales by period/agent/destination/service, lead conversion & sources,
quotation approval rate, average booking value, expected profitability,
balances, commissions, repeat customers, cancellations, refunds; filters,
sorting, CSV; real queries only; demo data labeled.

## 24. AI
Provider abstraction; lead extraction, quotation extraction, writing,
itinerary drafts, communication drafts, read-only business Q&A. Safety: no
invented records/availability/confirmations, no silent changes, human review,
confirmation for consequential actions, validated output, tenant+permission
enforcement, prompt-injection protection, data minimization, no unrestricted
DB access, labeled drafts, graceful errors. App fully usable without AI.

## 25. Integrations
Provider interfaces (flights, hotels, wholesalers, GDS, FX, maps, email,
WhatsApp, accounting, payments); no invented endpoints, no scraping, no fake
bookings; feature flags; manual alternative for every essential workflow.

## 26–28. Data, security, performance
Normalized schema (entity list in DATABASE_SCHEMA.md), migrations, ER diagram.
Security controls listed in SECURITY.md. Performance: server pagination,
indexes, debounced search, caching, lazy loading, skeletons, error
boundaries, safe retries, optimistic updates, concurrency & autosave
conflict handling, idempotent critical mutations.

## 29–30. Testing & demo data
See TESTING.md. Dev-only seed with fictional, labeled data; never in production.

## 31–35. Process
Phased delivery (ROADMAP.md), required docs (this folder), per-phase workflow,
Definition of Done (functional UI, persisted data, server validation,
authorization, tenant isolation, loading/error states, he/en, RTL/LTR,
mobile, tests executed or blocker documented, docs updated, nothing fake).
