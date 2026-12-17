# Permissions

Source of truth: `supabase/migrations/20261217000200_permission_catalog.sql`.
Mirror: `src/lib/auth/permissions.ts` (parity enforced by `tests/db/catalog.test.ts`).

## Model

* **Permission**: a key like `quotations.manage`. Catalog table `permissions`.
* **Role**: a named set of permissions *per agency*. Built-in roles are copied
  from immutable templates (`roles.agency_id is null`) when an agency is
  created and are marked `is_system` (immutable). Owners can create custom
  roles (`is_system = false`) and edit their permissions.
* **Override**: `membership_permission_overrides(membership_id, permission, granted)`
  grants or revokes one key for one member. Only owners manage overrides.
* **Effective permissions** = role permissions ∪ granted overrides − revoked
  overrides. `owner` always has all permissions (cannot be reduced).
* Evaluated by `private.effective_permissions(agency, user)`; exposed to the
  app via `rpc('current_user_permissions', { p_agency_id })`.

## Escalation guards (database-enforced)

| Rule | Where |
| --- | --- |
| Only owners can grant, invite, change or remove the `owner` role | `private.guard_memberships`, `private.guard_invitations` |
| An agency always keeps ≥ 1 active owner | `private.guard_memberships` |
| Members cannot change or delete their own membership | `private.guard_memberships` |
| Non-owners can only assign roles whose permissions are a subset of their own | `private.role_within_caller` |
| System roles and their permissions are immutable | `private.guard_system_roles` |
| Only owners define custom roles and overrides | RLS on `roles`, `role_permissions`, `membership_permission_overrides` |
| Memberships are created only via `create_agency` / `accept_invitation` | no INSERT grant on `agency_memberships` |
| Invitations are bound to the invited email, single-use, expire in 7 days, revocable | `accept_invitation` |

## Catalog and default roles

| Permission | Owner | Manager | Agent | Finance |
| --- | :-: | :-: | :-: | :-: |
| agency.settings.manage | ✓ | | | |
| team.view | ✓ | ✓ | ✓ | ✓ |
| team.manage | ✓ | ✓ | | |
| audit.view | ✓ | | | ✓ |
| leads.view_all | ✓ | ✓ | | |
| leads.manage | ✓ | ✓ | ✓ | |
| leads.assign | ✓ | ✓ | | |
| customers.view_all | ✓ | ✓ | | ✓ |
| customers.manage | ✓ | ✓ | ✓ | |
| customers.merge | ✓ | ✓ | | |
| passengers.sensitive.view | ✓ | ✓ | ✓ | |
| quotations.manage | ✓ | ✓ | ✓ | |
| bookings.manage | ✓ | ✓ | ✓ | |
| itineraries.manage | ✓ | ✓ | ✓ | |
| suppliers.manage | ✓ | ✓ | | ✓ |
| documents.manage | ✓ | ✓ | ✓ | ✓ |
| documents.sensitive.view | ✓ | ✓ | ✓ | |
| finance.view | ✓ | ✓ | | ✓ |
| finance.manage | ✓ | | | ✓ |
| finance.costs.view | ✓ | ✓ | ✓ | ✓ |
| commissions.view_all | ✓ | ✓ | | ✓ |
| reports.view | ✓ | ✓ | | ✓ |
| templates.manage | ✓ | ✓ | ✓ | |
| portal.manage | ✓ | ✓ | ✓ | |
| ai.use | ✓ | ✓ | ✓ | |

Notes:
* "Agent manages assigned customers": `*.view_all` absent means the agent sees
  only records assigned to them. RLS policies for CRM tables (Phase 2) will be
  `has_permission('customers.view_all') OR assigned_agent_id = auth.uid()`.
* Agents record payments "according to permissions": grant `finance.manage`
  via an override when an agency wants that.
* **Platform Super Admin** (`platform_admins`) is outside agencies: may list
  agencies and entitlements, has **no** access to tenant business data or
  documents by default.
* **Customer** (Phase 5) is not a member; access comes from explicit portal
  grants on specific travel records.

## Adding a permission

1. New migration inserting into `permissions` (and template `role_permissions`).
2. Add the key to `PERMISSIONS` in `permissions.ts`.
3. Add labels in `messages/he.json` and `messages/en.json` (`permissions.*`).
4. Use it in RLS policies via `private.has_permission(agency_id, '<key>')`.
5. Tests: `catalog.test.ts` and `i18n.test.ts` fail until 1–3 are consistent.
