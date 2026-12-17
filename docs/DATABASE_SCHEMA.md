# Database schema

Legend: ✅ implemented (migration exists) · 📐 designed, not yet migrated.

## Conventions (apply to every table)

* `id uuid primary key default gen_random_uuid()`.
* Tenant-owned tables: `agency_id uuid not null references agencies(id) on delete cascade`
  and `unique (agency_id, id)` so children can use **composite FKs**
  `(agency_id, parent_id) → parent(agency_id, id)`. This makes cross-tenant
  relationships impossible at the schema level.
* `created_at`, `updated_at timestamptz` (trigger `private.set_updated_at`),
  `created_by uuid` / `updated_by uuid` (actor attribution).
* Status columns are `text` + `check (status in (...))` (easier to evolve than enums).
* Money: `numeric(14,2)` amounts + `char(3)` currency. Never `float`.
  Converted amounts store `fx_rate numeric(18,8)`, `fx_rate_date date` and
  the converted value — historical rows never change when rates change.
* Archiving: `archived_at timestamptz` instead of deletes for business records.
  Posted financial records are never deleted; they are reversed.
* JSONB only for type-specific metadata, validated by `check (jsonb_typeof(...) = 'object')`
  plus Zod schemas in the app.
* RLS enabled on every table (asserted by `tests/db/catalog.test.ts`).
* Indexes: every FK used in filters, `(agency_id, created_at desc)` for lists,
  `pg_trgm` GIN indexes for search fields (Phase 2).

## Entity relationship overview

```mermaid
erDiagram
  agencies ||--|| agency_settings : has
  agencies ||--|| subscription_entitlements : has
  agencies ||--o{ agency_memberships : has
  agencies ||--o{ roles : defines
  roles ||--o{ role_permissions : grants
  permissions ||--o{ role_permissions : in
  agency_memberships }o--|| roles : "has role"
  agency_memberships ||--o{ membership_permission_overrides : overrides
  agencies ||--o{ invitations : issues
  profiles ||--o{ agency_memberships : "is member"

  agencies ||--o{ customers : owns
  customers ||--o{ customer_passengers : links
  passengers ||--o{ customer_passengers : links
  agencies ||--o{ leads : owns
  leads }o--o| customers : "converts to"
  customers ||--o{ travel_cases : has
  travel_cases ||--o{ quotations : has
  quotations ||--o{ quotation_versions : versions
  quotation_versions ||--o{ quotation_alternatives : offers
  quotation_alternatives ||--o{ quotation_components : contains
  quotation_versions ||--o{ quotation_approvals : approved
  quotation_approvals ||--o| bookings : "converted to"
  bookings ||--o{ booking_components : contains
  bookings ||--o{ booking_passengers : travels
  suppliers ||--o{ booking_components : supplies
  bookings ||--o{ customer_receivables : bills
  customer_payments ||--o{ customer_payment_allocations : allocates
  customer_receivables ||--o{ customer_payment_allocations : settled_by
  bookings ||--o{ supplier_payables : owes
  supplier_payments ||--o{ supplier_payment_allocations : allocates
  bookings ||--o{ itineraries : has
  itineraries ||--o{ itinerary_days : has
  itinerary_days ||--o{ itinerary_activities : has
  agencies ||--o{ documents : stores
  customers ||--o{ conversations : has
  conversations ||--o{ messages : has
```

## ✅ Foundation (migrations 0001, 0002)

| Table | Purpose / key columns |
| --- | --- |
| `profiles` | 1:1 `auth.users`. `email` (synced, read-only), `full_name`, `phone`, `locale`. Users update only display columns (column grants). |
| `platform_admins` | SaaS operators. No tenant data access implied. |
| `agencies` | Tenant. `name`, `slug` (unique, URL), `status` (active/suspended/archived), branding (`brand_primary`, `brand_accent`, `logo_path`), contact fields, `default_currency`, `timezone`, `default_locale`. |
| `agency_settings` | 1:1. Quotation validity days, number prefixes, default terms (he/en), `extra jsonb`. |
| `subscription_entitlements` | 1:1. `plan_key`, `status` (trialing/active/past_due/canceled), `trial_ends_at`, `max_members`, `features`, `limits`. Written only by service role / platform admin. |
| `feature_flags` | Global (`agency_id null`) or per-agency flags. |
| `permissions` | Catalog of permission keys. |
| `roles` | Templates (`agency_id null`) + per-agency roles; `is_system`. |
| `role_permissions` | Role ↔ permission. |
| `agency_memberships` | Agency ↔ user, `role_id` (composite FK to same agency's role), `status` (active/suspended). |
| `membership_permission_overrides` | Per-member grant/revoke. |
| `invitations` | `email`, `role_id`, `token_hash` (SHA-256, raw token never stored), `expires_at`, `accepted_at/by`, `revoked_at`. One open invitation per email per agency. |
| `activity_logs` | User-facing timeline events (`entity_type`, `entity_id`, `action`, `summary`). |
| `audit_logs` | Append-only security log (`actor_id`, `action`, `entity_type/id`, `before_data`, `after_data`). Written only by triggers; no client INSERT/UPDATE/DELETE grants. |

RPCs: `create_agency`, `create_invitation`, `accept_invitation`, `current_user_permissions`.

## 📐 CRM (Phase 2)

| Table | Key columns |
| --- | --- |
| `customers` | `first_name`, `last_name`, `display_name`, `phone_e164`, `email` (normalized), `address`, `preferred_locale`, `lead_source`, `assigned_agent_id`, `status`, `preferences jsonb` (travel/budget/destinations/hotel categories), `special_requests`, `internal_notes`, `merged_into_id`, `archived_at`. Partial unique indexes on `(agency_id, phone_e164)` and `(agency_id, lower(email))` where not merged → duplicate detection. |
| `passengers` | Legal names, `name_en_first/last` (as on passport), `date_of_birth`, `category` (adult/child/infant), `nationality`, `passport_number_enc` (pgsodium/Vault encrypted), `passport_last4`, `passport_expires_on`, `requirements`. Sensitive columns readable only with `passengers.sensitive.view` (via a view + column grants). |
| `customer_passengers` | `customer_id`, `passenger_id`, `relationship`. |
| `tags`, `customer_tags` | Agency tag dictionary + links. |
| `lead_stages` | Per-agency configurable pipeline (`key`, names he/en, `position`, `kind` open/won/lost/archived). Defaults copied on agency creation. |
| `leads` | Contact fields, `customer_id` (nullable until conversion), `destination`, `date_from/to`, `adults/children/infants`, `budget numeric`, `budget_currency`, `services text[]`, `priority`, `stage_id`, `position` (kanban order), `assigned_agent_id`, `next_follow_up_at`, `last_interaction_at`, `lost_reason`. |
| `lead_stage_history` | Stage transitions with actor + timestamp. |
| `travel_cases` | Groups quotations/bookings for one trip request of a customer. |
| `customer_merges` | Audit of merges (source, target, field decisions). |

## 📐 Suppliers (Phase 4)

`suppliers` (category, contacts, website, destinations, default currency, payment & cancellation terms) and `supplier_products` (reusable hotel/flight/transfer data with `last_verified_at` and historical price entries distinct from current verified prices).

## 📐 Quotations (Phase 3)

| Table | Key columns |
| --- | --- |
| `quotations` | `number` (per-agency sequence + prefix), `customer_id`, `travel_case_id`, `status` (draft/ready/sent/viewed/change_requested/approved/rejected/expired/converted/cancelled), `current_version_id`, `expires_at`, `version` (optimistic lock). |
| `quotation_versions` | Immutable once sent: `version_no`, `content_snapshot jsonb` (public projection), `created_by`. Autosave writes a draft version; "send" freezes it. |
| `quotation_alternatives` | Options within a version (title, `is_default`, position). |
| `quotation_components` | `type` (flight/hotel/package/cruise/transfer/car/attraction/tour/train/baggage/insurance/service/text/custom), `position`, `details jsonb` (type-specific, Zod-validated), `supplier_id`, `quantity`, `pricing_basis` (per_person/per_room/per_group), `cost_amount`, `cost_currency`, `sell_amount`, `sell_currency`, `markup_type/value`, `is_optional`, `fx_*` snapshot. Internal fields never leave the server in public projections. |
| `quotation_approvals` | `version_id`, `alternative_id`, `selected_addons uuid[]`, `approved_at`, `approved_by_customer_id`, `idempotency_key unique`, terms snapshot. |

## 📐 Bookings (Phase 4)

`bookings` (`number`, `customer_id`, `approval_id unique` → prevents double conversion, `approved_snapshot jsonb`, status set from spec, `payment_status`, `operational_status`, travel dates, destination, `assigned_agent_id`, commission rule snapshot), `booking_components` (from quotation components + `confirmation_status` per component, `supplier_reference`, `supplier_confirmation_no`), `booking_passengers`, `booking_checklist_items`.
Booking status `confirmed` is computed/validated: trigger rejects it while any required component is not confirmed.

## 📐 Finance (Phase 4)

| Table | Notes |
| --- | --- |
| `exchange_rate_snapshots` | `base`, `quote`, `rate`, `rate_date`, `source`. Referenced, never updated. |
| `customer_receivables` | What the customer owes per booking: `amount`, `currency`, `due_date`, `kind` (deposit/installment/balance). |
| `customer_payments` | `amount`, `currency`, `method` (bank_transfer/card_external/cash/payment_app/other), `reference`, `received_at`, `payer_name`, `receipt_document_id`, `status` (posted/reversed). No card numbers/CVV columns exist. |
| `customer_payment_allocations` | Payment ↔ receivable, amount in payment currency + converted. Check: sum(allocations) ≤ payment amount (constraint trigger). |
| `supplier_payables`, `supplier_payments`, `supplier_payment_allocations` | Mirror of the customer side. |
| `expenses`, `refunds`, `credits`, `discounts` | Typed records linked to bookings. |
| `financial_adjustments` | Reversals/corrections with `reverses_id` and reason. Posted rows are immutable (trigger). |
| `commission_rules`, `commissions` | Rule kind (fixed / % of selling / % of profit / custom), snapshot on each booking. |

Balances are computed by SQL views (`booking_financial_summary`) inside transactions; the UI never calculates authoritative totals.

## 📐 Itineraries, documents, communication, tasks (Phases 5–6)

* `itineraries` (booking/customer, `published_at`, version), `itinerary_days` (date, position, destination), `itinerary_activities` (start/end with **timezone** columns, location, `source_component_id` unique per itinerary → idempotent imports, `kind`).
* `documents` (`storage_path` in private bucket, `category`, links to customer/passenger/booking, `visibility` internal/customer, `review_status`, `scan_status` (pending/clean/infected/quarantined), `expires_on`, `retention_until`, `uploaded_by`). Storage RLS mirrors table RLS; downloads only via short-lived signed URLs.
* `conversations`, `messages` (sender kind agent/customer/system, attachments → documents, `read_at`), `communication_log` (manually recorded vs. generated vs. verified delivery — explicit `kind`).
* `templates` (message/quotation/itinerary, locale, body with variables).
* `tasks` (assignee, priority, due, related entity, recurrence rule), `notifications` (recipient, kind, payload, `dedupe_key unique` → idempotent jobs, `read_at`).
* `customer_portal_access_grants` (customer user ↔ customer record, scope, `expires_at`, `revoked_at`) and `share_links` (token hash, target, expiry, revocation, view counts).

## Retention (to be finalized with legal counsel)

* Passport scans: delete N days after trip end unless a legal hold applies (configurable per agency).
* Audit logs: retained ≥ 7 years for financial actions (configurable).
* Archived customers: anonymization job after configurable period.
