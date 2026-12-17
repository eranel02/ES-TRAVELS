-- =============================================================================
-- ES TRAVELS — Migration 0001: multi-tenant foundation
--
-- Agencies (tenants), memberships, configurable roles & permissions,
-- invitations, platform admins, entitlements, feature flags and audit logs.
--
-- Security model (see docs/SECURITY.md, docs/PERMISSIONS.md):
--   * Every tenant-owned table carries agency_id and has RLS enabled.
--   * RLS helper functions live in schema `private` (not exposed by PostgREST)
--     and are SECURITY DEFINER so they can read memberships without recursion.
--   * Privileged multi-step operations (create agency, accept invitation) are
--     SECURITY DEFINER RPCs that validate auth.uid() themselves.
--   * Audit logs are append-only and written only by triggers.
-- =============================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Generic helpers
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '' check (char_length(full_name) <= 200),
  phone text check (phone is null or char_length(phone) <= 32),
  locale text not null default 'he' check (locale in ('he', 'en')),
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- Create a profile automatically for every new auth user.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, locale)
  values (
    new.id,
    lower(new.email),
    coalesce(left(new.raw_user_meta_data ->> 'full_name', 200), ''),
    case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'he' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Keep the (read-only) email copy in sync when a user changes their address.
create or replace function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function private.handle_user_email_change();

-- -----------------------------------------------------------------------------
-- Platform administration
-- -----------------------------------------------------------------------------
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Agencies (tenants)
-- -----------------------------------------------------------------------------
create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique
    check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$'),
  status text not null default 'active'
    check (status in ('active', 'suspended', 'archived')),
  logo_path text,
  brand_primary text not null default '#0b2545'
    check (brand_primary ~ '^#[0-9a-fA-F]{6}$'),
  brand_accent text not null default '#0f9fb5'
    check (brand_accent ~ '^#[0-9a-fA-F]{6}$'),
  contact_email text check (contact_email is null or char_length(contact_email) <= 254),
  contact_phone text check (contact_phone is null or char_length(contact_phone) <= 32),
  address text check (address is null or char_length(address) <= 500),
  website text check (website is null or char_length(website) <= 300),
  default_currency char(3) not null default 'ILS' check (default_currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'Asia/Jerusalem' check (char_length(timezone) <= 64),
  default_locale text not null default 'he' check (default_locale in ('he', 'en')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger agencies_updated_at before update on public.agencies
  for each row execute function private.set_updated_at();

-- Flexible, agency-specific settings (validated in the application layer).
create table public.agency_settings (
  agency_id uuid primary key references public.agencies (id) on delete cascade,
  quotation_validity_days integer not null default 7
    check (quotation_validity_days between 1 and 365),
  quotation_number_prefix text not null default 'Q'
    check (quotation_number_prefix ~ '^[A-Z0-9-]{1,8}$'),
  booking_number_prefix text not null default 'B'
    check (booking_number_prefix ~ '^[A-Z0-9-]{1,8}$'),
  default_terms_he text check (default_terms_he is null or char_length(default_terms_he) <= 20000),
  default_terms_en text check (default_terms_en is null or char_length(default_terms_en) <= 20000),
  extra jsonb not null default '{}'::jsonb check (jsonb_typeof(extra) = 'object'),
  updated_at timestamptz not null default now()
);

create trigger agency_settings_updated_at before update on public.agency_settings
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- SaaS readiness: entitlements and feature flags (no live billing in MVP)
-- -----------------------------------------------------------------------------
create table public.subscription_entitlements (
  agency_id uuid primary key references public.agencies (id) on delete cascade,
  plan_key text not null default 'internal' check (char_length(plan_key) <= 40),
  status text not null default 'active'
    check (status in ('trialing', 'active', 'past_due', 'canceled')),
  trial_ends_at timestamptz,
  max_members integer check (max_members is null or max_members > 0),
  features jsonb not null default '{}'::jsonb check (jsonb_typeof(features) = 'object'),
  limits jsonb not null default '{}'::jsonb check (jsonb_typeof(limits) = 'object'),
  updated_at timestamptz not null default now()
);

create trigger subscription_entitlements_updated_at before update on public.subscription_entitlements
  for each row execute function private.set_updated_at();

create table public.feature_flags (
  id uuid primary key default gen_random_uuid(),
  key text not null check (key ~ '^[a-z0-9_.]{2,64}$'),
  agency_id uuid references public.agencies (id) on delete cascade,
  enabled boolean not null default false,
  description text,
  updated_at timestamptz not null default now()
);

-- One global row per key (agency_id null) and at most one override per agency.
create unique index feature_flags_global_key on public.feature_flags (key) where agency_id is null;
create unique index feature_flags_agency_key on public.feature_flags (agency_id, key) where agency_id is not null;

-- -----------------------------------------------------------------------------
-- Permissions catalog, roles, role permissions
-- -----------------------------------------------------------------------------
create table public.permissions (
  key text primary key check (key ~ '^[a-z_]+(\.[a-z_]+)+$'),
  category text not null,
  is_sensitive boolean not null default false
);

-- Roles. agency_id null => immutable platform template copied into each agency.
create table public.roles (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid references public.agencies (id) on delete cascade,
  key text not null check (key ~ '^[a-z0-9_]{2,40}$'),
  name_he text not null check (char_length(name_he) between 1 and 80),
  name_en text not null check (char_length(name_en) between 1 and 80),
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, id)
);

create unique index roles_template_key on public.roles (key) where agency_id is null;
create unique index roles_agency_key on public.roles (agency_id, key) where agency_id is not null;

create trigger roles_updated_at before update on public.roles
  for each row execute function private.set_updated_at();

create table public.role_permissions (
  role_id uuid not null references public.roles (id) on delete cascade,
  permission_key text not null references public.permissions (key) on delete cascade,
  primary key (role_id, permission_key)
);

-- -----------------------------------------------------------------------------
-- Memberships
-- -----------------------------------------------------------------------------
create table public.agency_memberships (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role_id uuid not null,
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, user_id),
  unique (agency_id, id),
  -- Composite FK: a membership can only reference a role of the SAME agency.
  foreign key (agency_id, role_id) references public.roles (agency_id, id)
);

create index agency_memberships_user on public.agency_memberships (user_id) where status = 'active';

create trigger agency_memberships_updated_at before update on public.agency_memberships
  for each row execute function private.set_updated_at();

-- Per-member permission overrides (grant or revoke on top of the role).
create table public.membership_permission_overrides (
  agency_id uuid not null,
  membership_id uuid not null,
  permission_key text not null references public.permissions (key) on delete cascade,
  granted boolean not null,
  primary key (membership_id, permission_key),
  foreign key (agency_id, membership_id)
    references public.agency_memberships (agency_id, id) on delete cascade
);

-- -----------------------------------------------------------------------------
-- Invitations (token stored only as a SHA-256 hash)
-- -----------------------------------------------------------------------------
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  role_id uuid not null,
  token_hash text not null unique check (char_length(token_hash) = 64),
  invited_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (agency_id, role_id) references public.roles (agency_id, id) on delete cascade,
  check (expires_at > created_at)
);

create unique index invitations_one_open_per_email
  on public.invitations (agency_id, lower(email))
  where accepted_at is null and revoked_at is null;

-- -----------------------------------------------------------------------------
-- Activity log (user-facing timeline) and audit log (security/compliance)
-- -----------------------------------------------------------------------------
create table public.activity_logs (
  id bigint generated always as identity primary key,
  agency_id uuid not null references public.agencies (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  entity_type text not null,
  entity_id uuid,
  action text not null,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index activity_logs_entity on public.activity_logs (agency_id, entity_type, entity_id, created_at desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  agency_id uuid references public.agencies (id) on delete set null,
  actor_id uuid,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_agency_time on public.audit_logs (agency_id, created_at desc);

-- =============================================================================
-- Authorization helpers (SECURITY DEFINER, schema private)
-- =============================================================================
create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create or replace function private.is_member(p_agency_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.agency_memberships m
    join public.agencies a on a.id = m.agency_id
    where m.agency_id = p_agency_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and a.status = 'active'
  );
$$;

-- Effective permissions = role permissions + granted overrides - revoked overrides.
-- The `owner` role always has every permission.
create or replace function private.effective_permissions(p_agency_id uuid, p_user_id uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  with m as (
    select m.id, r.key as role_key, m.role_id
    from public.agency_memberships m
    join public.roles r on r.id = m.role_id
    join public.agencies a on a.id = m.agency_id
    where m.agency_id = p_agency_id
      and m.user_id = p_user_id
      and m.status = 'active'
      and a.status = 'active'
  )
  select p.key from public.permissions p, m where m.role_key = 'owner'
  union
  (
    select rp.permission_key
    from m join public.role_permissions rp on rp.role_id = m.role_id
    union
    select o.permission_key
    from m join public.membership_permission_overrides o on o.membership_id = m.id
    where o.granted
  )
  except
  select o.permission_key
  from m join public.membership_permission_overrides o on o.membership_id = m.id
  where not o.granted and m.role_key <> 'owner';
$$;

create or replace function private.has_permission(p_agency_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.effective_permissions(p_agency_id, auth.uid()) k
    where k = p_permission
  );
$$;

create or replace function private.is_owner(p_agency_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.agency_memberships m
    join public.roles r on r.id = m.role_id
    where m.agency_id = p_agency_id and m.user_id = auth.uid()
      and m.status = 'active' and r.key = 'owner'
  );
$$;

create or replace function private.shares_agency_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.agency_memberships mine
    join public.agency_memberships theirs on theirs.agency_id = mine.agency_id
    where mine.user_id = auth.uid() and mine.status = 'active'
      and theirs.user_id = p_user_id
  );
$$;

-- True when every permission of p_role_id is also held by the caller. Prevents
-- non-owners from granting access they do not have themselves.
create or replace function private.role_within_caller(p_agency_id uuid, p_role_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_owner(p_agency_id) or not exists (
    select rp.permission_key from public.role_permissions rp where rp.role_id = p_role_id
    except
    select private.effective_permissions(p_agency_id, auth.uid())
  );
$$;

revoke all on all functions in schema private from public;
grant execute on function
  private.is_platform_admin(),
  private.is_member(uuid),
  private.has_permission(uuid, text),
  private.is_owner(uuid),
  private.shares_agency_with(uuid)
to authenticated;

-- =============================================================================
-- Integrity guards
-- =============================================================================

-- System roles (owner, manager, …) and templates are immutable via the API.
create or replace function private.guard_system_roles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.roles;
begin
  if current_setting('app.bypass_guards', true) = 'on' then
    return coalesce(new, old);
  end if;
  if tg_table_name = 'roles' then
    v_role := coalesce(old, new);
    if v_role.is_system or v_role.agency_id is null
       or (tg_op <> 'DELETE' and (new.is_system or new.agency_id is null)) then
      raise exception 'system roles cannot be modified' using errcode = '42501';
    end if;
  else
    select * into v_role from public.roles where id = coalesce(new.role_id, old.role_id);
    if v_role.is_system or v_role.agency_id is null then
      raise exception 'system role permissions cannot be modified' using errcode = '42501';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger roles_guard before insert or update or delete on public.roles
  for each row execute function private.guard_system_roles();
create trigger role_permissions_guard before insert or update or delete on public.role_permissions
  for each row execute function private.guard_system_roles();

-- Owner protection: only owners may grant/revoke the owner role, an agency must
-- always keep at least one active owner, and members cannot edit themselves.
create or replace function private.guard_memberships()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_role uuid;
  v_remaining int;
begin
  if current_setting('app.bypass_guards', true) = 'on' then
    return coalesce(new, old);
  end if;

  select id into v_owner_role from public.roles
  where agency_id = coalesce(new.agency_id, old.agency_id) and key = 'owner';

  if tg_op = 'UPDATE' and (new.agency_id <> old.agency_id or new.user_id <> old.user_id) then
    raise exception 'membership tenant and user are immutable' using errcode = '42501';
  end if;

  if tg_op in ('UPDATE', 'DELETE') and old.user_id = auth.uid() then
    raise exception 'you cannot change your own membership' using errcode = '42501';
  end if;

  if (tg_op in ('INSERT', 'UPDATE') and new.role_id = v_owner_role)
     or (tg_op in ('UPDATE', 'DELETE') and old.role_id = v_owner_role) then
    if not private.is_owner(coalesce(new.agency_id, old.agency_id)) then
      raise exception 'only owners can manage owner memberships' using errcode = '42501';
    end if;
  end if;

  if tg_op in ('INSERT', 'UPDATE') and not private.role_within_caller(new.agency_id, new.role_id) then
    raise exception 'cannot assign a role with permissions you do not hold' using errcode = '42501';
  end if;

  if tg_op in ('UPDATE', 'DELETE') and old.role_id = v_owner_role then
    select count(*) into v_remaining
    from public.agency_memberships
    where agency_id = old.agency_id and role_id = v_owner_role and status = 'active'
      and id <> old.id;
    if v_remaining = 0 and (tg_op = 'DELETE' or new.role_id <> v_owner_role or new.status <> 'active') then
      raise exception 'an agency must keep at least one active owner' using errcode = '23514';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

create trigger agency_memberships_guard before insert or update or delete on public.agency_memberships
  for each row execute function private.guard_memberships();

-- Only owners may invite new owners.
create or replace function private.guard_invitations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('app.bypass_guards', true) = 'on' then
    return new;
  end if;
  if exists (select 1 from public.roles where id = new.role_id and key = 'owner')
     and not private.is_owner(new.agency_id) then
    raise exception 'only owners can invite owners' using errcode = '42501';
  end if;
  if not private.role_within_caller(new.agency_id, new.role_id) then
    raise exception 'cannot invite with a role whose permissions you do not hold' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then
    new.invited_by := auth.uid();
    new.accepted_at := null;
    new.accepted_by := null;
  elsif new.token_hash <> old.token_hash or new.email <> old.email
        or new.agency_id <> old.agency_id or new.accepted_at is distinct from old.accepted_at then
    raise exception 'invitation fields are immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger invitations_guard before insert or update on public.invitations
  for each row execute function private.guard_invitations();

-- =============================================================================
-- Audit trigger (append-only log)
-- =============================================================================
create or replace function private.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_agency uuid;
  v_before jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_after jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_entity text;
begin
  -- Never write secrets into the audit log.
  v_before := v_before - 'token_hash';
  v_after := v_after - 'token_hash';

  if tg_table_name = 'agencies' then
    v_agency := coalesce(new.id, old.id);
  elsif tg_table_name = 'role_permissions' then
    select agency_id into v_agency from public.roles
    where id = coalesce((v_after ->> 'role_id')::uuid, (v_before ->> 'role_id')::uuid);
  else
    v_agency := coalesce(v_after ->> 'agency_id', v_before ->> 'agency_id')::uuid;
  end if;

  v_entity := coalesce(v_after ->> 'id', v_before ->> 'id',
                       v_after ->> 'role_id', v_before ->> 'role_id',
                       v_after ->> 'membership_id', v_before ->> 'membership_id',
                       v_after ->> 'agency_id', v_before ->> 'agency_id');

  insert into public.audit_logs (agency_id, actor_id, action, entity_type, entity_id, before_data, after_data)
  values (v_agency, auth.uid(), lower(tg_op), tg_table_name, v_entity, v_before, v_after);
  return null;
end;
$$;

create trigger audit_agencies after insert or update or delete on public.agencies
  for each row execute function private.audit_row();
create trigger audit_agency_settings after insert or update or delete on public.agency_settings
  for each row execute function private.audit_row();
create trigger audit_memberships after insert or update or delete on public.agency_memberships
  for each row execute function private.audit_row();
create trigger audit_overrides after insert or update or delete on public.membership_permission_overrides
  for each row execute function private.audit_row();
create trigger audit_roles after insert or update or delete on public.roles
  for each row execute function private.audit_row();
create trigger audit_role_permissions after insert or update or delete on public.role_permissions
  for each row execute function private.audit_row();
create trigger audit_invitations after insert or update or delete on public.invitations
  for each row execute function private.audit_row();
create trigger audit_entitlements after insert or update or delete on public.subscription_entitlements
  for each row execute function private.audit_row();

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.agencies enable row level security;
alter table public.agency_settings enable row level security;
alter table public.subscription_entitlements enable row level security;
alter table public.feature_flags enable row level security;
alter table public.permissions enable row level security;
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.agency_memberships enable row level security;
alter table public.membership_permission_overrides enable row level security;
alter table public.invitations enable row level security;
alter table public.activity_logs enable row level security;
alter table public.audit_logs enable row level security;

-- Explicit grants: anonymous users get nothing; authenticated users are
-- constrained by the policies below.
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.platform_admins to authenticated;
grant select, update on public.agencies to authenticated;
grant select, update on public.agency_settings to authenticated;
grant select on public.subscription_entitlements to authenticated;
grant select on public.feature_flags to authenticated;
grant select on public.permissions to authenticated;
grant select, insert, update, delete on public.roles to authenticated;
grant select, insert, delete on public.role_permissions to authenticated;
grant select, update, delete on public.agency_memberships to authenticated;
grant select, insert, update, delete on public.membership_permission_overrides to authenticated;
grant select, insert, update on public.invitations to authenticated;
grant select on public.activity_logs to authenticated;
grant select on public.audit_logs to authenticated;
-- Column-level protection: users may only update their own display fields.
revoke update on public.profiles from authenticated;
grant update (full_name, phone, locale, avatar_path) on public.profiles to authenticated;
revoke update on public.agencies from authenticated;
grant update (name, logo_path, brand_primary, brand_accent, contact_email, contact_phone,
              address, website, default_currency, timezone, default_locale)
  on public.agencies to authenticated;
revoke update on public.agency_memberships from authenticated;
grant update (role_id, status) on public.agency_memberships to authenticated;
revoke update on public.invitations from authenticated;
grant update (revoked_at) on public.invitations to authenticated;

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or private.shares_agency_with(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- platform_admins: a user can only see whether they are an admin.
create policy platform_admins_self on public.platform_admins for select to authenticated
  using (user_id = auth.uid());

-- agencies
create policy agencies_select on public.agencies for select to authenticated
  using (private.is_member(id) or private.is_platform_admin());
create policy agencies_update on public.agencies for update to authenticated
  using (private.has_permission(id, 'agency.settings.manage'))
  with check (private.has_permission(id, 'agency.settings.manage'));

-- agency_settings
create policy agency_settings_select on public.agency_settings for select to authenticated
  using (private.is_member(agency_id));
create policy agency_settings_update on public.agency_settings for update to authenticated
  using (private.has_permission(agency_id, 'agency.settings.manage'))
  with check (private.has_permission(agency_id, 'agency.settings.manage'));

-- entitlements & flags: readable by members, writable only by service role.
create policy entitlements_select on public.subscription_entitlements for select to authenticated
  using (private.is_member(agency_id) or private.is_platform_admin());
create policy feature_flags_select on public.feature_flags for select to authenticated
  using (agency_id is null or private.is_member(agency_id));

-- permissions catalog
create policy permissions_select on public.permissions for select to authenticated using (true);

-- roles
create policy roles_select on public.roles for select to authenticated
  using (agency_id is null or private.is_member(agency_id));
-- Defining roles changes what access means, so only owners may do it.
create policy roles_insert on public.roles for insert to authenticated
  with check (agency_id is not null and private.is_owner(agency_id));
create policy roles_update on public.roles for update to authenticated
  using (private.is_owner(agency_id)) with check (private.is_owner(agency_id));
create policy roles_delete on public.roles for delete to authenticated
  using (private.is_owner(agency_id));

-- role_permissions
create policy role_permissions_select on public.role_permissions for select to authenticated
  using (exists (select 1 from public.roles r where r.id = role_id
                 and (r.agency_id is null or private.is_member(r.agency_id))));
create policy role_permissions_insert on public.role_permissions for insert to authenticated
  with check (exists (select 1 from public.roles r where r.id = role_id
                      and private.is_owner(r.agency_id)));
create policy role_permissions_delete on public.role_permissions for delete to authenticated
  using (exists (select 1 from public.roles r where r.id = role_id
                 and private.is_owner(r.agency_id)));

-- memberships (created only through create_agency / accept_invitation RPCs)
create policy memberships_select on public.agency_memberships for select to authenticated
  using (private.is_member(agency_id));
create policy memberships_update on public.agency_memberships for update to authenticated
  using (private.has_permission(agency_id, 'team.manage'))
  with check (private.has_permission(agency_id, 'team.manage'));
create policy memberships_delete on public.agency_memberships for delete to authenticated
  using (private.has_permission(agency_id, 'team.manage'));

-- overrides
create policy overrides_select on public.membership_permission_overrides for select to authenticated
  using (private.is_member(agency_id));
create policy overrides_write on public.membership_permission_overrides for all to authenticated
  using (private.is_owner(agency_id)) with check (private.is_owner(agency_id));

-- invitations
create policy invitations_select on public.invitations for select to authenticated
  using (private.has_permission(agency_id, 'team.manage'));
create policy invitations_insert on public.invitations for insert to authenticated
  with check (private.has_permission(agency_id, 'team.manage'));
create policy invitations_update on public.invitations for update to authenticated
  using (private.has_permission(agency_id, 'team.manage'))
  with check (private.has_permission(agency_id, 'team.manage'));

-- logs
create policy activity_logs_select on public.activity_logs for select to authenticated
  using (private.is_member(agency_id));
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (agency_id is not null and private.has_permission(agency_id, 'audit.view'));

-- =============================================================================
-- RPCs
-- =============================================================================

-- Effective permissions of the current user in an agency (empty if not a member).
create or replace function public.current_user_permissions(p_agency_id uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select private.effective_permissions(p_agency_id, auth.uid());
$$;

-- Create a new agency workspace with the caller as owner.
create or replace function public.create_agency(
  p_name text,
  p_slug text,
  p_default_locale text default 'he',
  p_default_currency text default 'ILS',
  p_timezone text default 'Asia/Jerusalem'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_agency uuid;
  v_template record;
  v_role uuid;
  v_owner_role uuid;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- Abuse guard: a single user may create at most 5 agencies.
  if (select count(*) from public.agencies where created_by = v_user) >= 5 then
    raise exception 'agency limit reached' using errcode = '54000';
  end if;

  perform set_config('app.bypass_guards', 'on', true);

  insert into public.agencies (name, slug, default_locale, default_currency, timezone, created_by)
  values (trim(p_name), lower(trim(p_slug)), p_default_locale, upper(p_default_currency), p_timezone, v_user)
  returning id into v_agency;

  insert into public.agency_settings (agency_id) values (v_agency);
  insert into public.subscription_entitlements (agency_id, plan_key, status)
  values (v_agency, 'internal', 'active');

  -- Copy role templates (and their permissions) into the agency.
  for v_template in select * from public.roles where agency_id is null loop
    insert into public.roles (agency_id, key, name_he, name_en, is_system)
    values (v_agency, v_template.key, v_template.name_he, v_template.name_en, true)
    returning id into v_role;

    insert into public.role_permissions (role_id, permission_key)
    select v_role, permission_key from public.role_permissions where role_id = v_template.id;

    if v_template.key = 'owner' then
      v_owner_role := v_role;
    end if;
  end loop;

  insert into public.agency_memberships (agency_id, user_id, role_id)
  values (v_agency, v_user, v_owner_role);

  perform set_config('app.bypass_guards', 'off', true);
  return v_agency;
end;
$$;

-- Accept an invitation with the raw token from the invitation link.
create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_email text;
  v_inv public.invitations;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select email into v_email from auth.users where id = v_user;

  select * into v_inv from public.invitations
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
  for update;

  if v_inv.id is null or v_inv.revoked_at is not null or v_inv.accepted_at is not null
     or v_inv.expires_at < now() then
    raise exception 'invitation is invalid or expired' using errcode = 'P0002';
  end if;

  if lower(v_inv.email) <> lower(v_email) then
    raise exception 'invitation was issued to a different email address' using errcode = '42501';
  end if;

  perform set_config('app.bypass_guards', 'on', true);

  insert into public.agency_memberships (agency_id, user_id, role_id)
  values (v_inv.agency_id, v_user, v_inv.role_id)
  on conflict (agency_id, user_id) do update set role_id = excluded.role_id, status = 'active';

  update public.invitations
  set accepted_at = now(), accepted_by = v_user
  where id = v_inv.id;

  perform set_config('app.bypass_guards', 'off', true);
  return v_inv.agency_id;
end;
$$;

-- Create an invitation; returns the raw token ONCE (only its hash is stored).
create or replace function public.create_invitation(p_agency_id uuid, p_email text, p_role_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
  v_max int;
  v_count int;
begin
  if not private.has_permission(p_agency_id, 'team.manage') then
    raise exception 'permission denied' using errcode = '42501';
  end if;

  select max_members into v_max from public.subscription_entitlements where agency_id = p_agency_id;
  if v_max is not null then
    select count(*) into v_count from public.agency_memberships where agency_id = p_agency_id;
    if v_count >= v_max then
      raise exception 'member limit reached for plan' using errcode = '54000';
    end if;
  end if;

  -- Replace any open invitation for the same email.
  update public.invitations set revoked_at = now()
  where agency_id = p_agency_id and lower(email) = lower(trim(p_email))
    and accepted_at is null and revoked_at is null;

  insert into public.invitations (agency_id, email, role_id, token_hash)
  values (p_agency_id, lower(trim(p_email)), p_role_id,
          encode(extensions.digest(v_token, 'sha256'), 'hex'));

  return v_token;
end;
$$;

revoke all on function public.current_user_permissions(uuid) from public, anon;
revoke all on function public.create_agency(text, text, text, text, text) from public, anon;
revoke all on function public.accept_invitation(text) from public, anon;
revoke all on function public.create_invitation(uuid, text, uuid) from public, anon;
grant execute on function public.current_user_permissions(uuid) to authenticated;
grant execute on function public.create_agency(text, text, text, text, text) to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;
grant execute on function public.create_invitation(uuid, text, uuid) to authenticated;
