-- =============================================================================
-- ES TRAVELS — Migration 0002: permission catalog and role templates
--
-- Reference data (not demo data). Must stay in sync with
-- src/lib/auth/permissions.ts — enforced by tests/db/catalog.test.ts.
-- =============================================================================

-- Template roles are system roles; the guard trigger blocks them otherwise.
select set_config('app.bypass_guards', 'on', false);

insert into public.permissions (key, category, is_sensitive) values
  ('agency.settings.manage',     'agency',     false),
  ('team.view',                  'team',       false),
  ('team.manage',                'team',       false),
  ('audit.view',                 'agency',     true),
  ('leads.view_all',             'crm',        false),
  ('leads.manage',               'crm',        false),
  ('leads.assign',               'crm',        false),
  ('customers.view_all',         'crm',        false),
  ('customers.manage',           'crm',        false),
  ('customers.merge',            'crm',        false),
  ('passengers.sensitive.view',  'crm',        true),
  ('quotations.manage',          'sales',      false),
  ('bookings.manage',            'operations', false),
  ('itineraries.manage',         'operations', false),
  ('suppliers.manage',           'operations', false),
  ('documents.manage',           'documents',  false),
  ('documents.sensitive.view',   'documents',  true),
  ('finance.view',               'finance',    true),
  ('finance.manage',             'finance',    true),
  ('finance.costs.view',         'finance',    true),
  ('commissions.view_all',       'finance',    true),
  ('reports.view',               'reports',    false),
  ('templates.manage',           'content',    false),
  ('portal.manage',              'portal',     false),
  ('ai.use',                     'ai',         false)
on conflict (key) do nothing;

-- Role templates (agency_id null). create_agency() copies them per agency.
insert into public.roles (agency_id, key, name_he, name_en, is_system) values
  (null, 'owner',   'בעלים',       'Owner',         true),
  (null, 'manager', 'מנהל/ת',      'Manager',       true),
  (null, 'agent',   'סוכן/ת',      'Travel agent',  true),
  (null, 'finance', 'כספים',       'Finance',       true);

-- Owner: implicitly has every permission (see private.effective_permissions);
-- rows are still stored so the UI can list them.
insert into public.role_permissions (role_id, permission_key)
select r.id, p.key from public.roles r cross join public.permissions p
where r.agency_id is null and r.key = 'owner';

insert into public.role_permissions (role_id, permission_key)
select r.id, k from public.roles r, unnest(array[
  'team.view', 'team.manage',
  'leads.view_all', 'leads.manage', 'leads.assign',
  'customers.view_all', 'customers.manage', 'customers.merge',
  'passengers.sensitive.view',
  'quotations.manage', 'bookings.manage', 'itineraries.manage', 'suppliers.manage',
  'documents.manage', 'documents.sensitive.view',
  'finance.view', 'finance.costs.view', 'commissions.view_all',
  'reports.view', 'templates.manage', 'portal.manage', 'ai.use'
]) k
where r.agency_id is null and r.key = 'manager';

insert into public.role_permissions (role_id, permission_key)
select r.id, k from public.roles r, unnest(array[
  'team.view',
  'leads.manage',
  'customers.manage',
  'passengers.sensitive.view',
  'quotations.manage', 'bookings.manage', 'itineraries.manage',
  'documents.manage', 'documents.sensitive.view',
  'finance.costs.view',
  'templates.manage', 'portal.manage', 'ai.use'
]) k
where r.agency_id is null and r.key = 'agent';

insert into public.role_permissions (role_id, permission_key)
select r.id, k from public.roles r, unnest(array[
  'team.view',
  'customers.view_all',
  'suppliers.manage',
  'documents.manage',
  'finance.view', 'finance.manage', 'finance.costs.view', 'commissions.view_all',
  'reports.view', 'audit.view'
]) k
where r.agency_id is null and r.key = 'finance';

select set_config('app.bypass_guards', 'off', false);
