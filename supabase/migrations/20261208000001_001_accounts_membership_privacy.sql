-- Migration 001: Accounts, Membership Authorization, Invitations, Settings, Privacy & Private Avatars
-- Security model: Deny-by-default RLS on all tables, least-privilege grants, server-enforced membership.

create extension if not exists pgcrypto with schema extensions;

-- Non-exposed schema for internal authorization helpers
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Domain enums
create type public.membership_status as enum (
  'pending_onboarding',
  'active',
  'suspended',
  'pending_deletion'
);

create type public.theme_preference as enum ('light', 'dark', 'system');

create type public.calculation_method as enum (
  'Karachi',
  'MuslimWorldLeague',
  'Egyptian',
  'UmmAlQura',
  'NorthAmerica',
  'Dubai',
  'Kuwait',
  'Qatar',
  'Singapore',
  'Tehran',
  'Turkey'
);

create type public.madhab as enum ('Hanafi', 'Shafi');
create type public.admin_role as enum ('admin', 'super_admin');
create type public.registration_mode as enum ('invite_only', 'open');

-- Generic updated_at trigger helper
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Validate IANA timezone against Postgres timezone database
create or replace function private.validate_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid_timezone' using errcode = '22023';
  end if;
  return new;
end;
$$;

-- 1. Application settings (admin-managed; invite_only by default)
create table public.app_settings (
  key text primary key check (key = 'global'),
  registration_mode public.registration_mode not null default 'invite_only',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

insert into public.app_settings (key, registration_mode)
values ('global', 'invite_only')
on conflict (key) do nothing;

alter table public.app_settings enable row level security;
revoke all on table public.app_settings from public, anon, authenticated;

create trigger trg_app_settings_updated_at
  before update on public.app_settings
  for each row execute function private.set_updated_at();

-- 2. Admin roles (server/operator-managed only; zero client grants)
create table public.admin_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.admin_role not null default 'admin',
  created_at timestamptz not null default now()
);

alter table public.admin_roles enable row level security;
revoke all on table public.admin_roles from public, anon, authenticated;

-- 3. Registration invitations (SHA-256 hashed, expiring, single-use, atomic)
create table public.registration_invites (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (char_length(token_hash) = 64),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint chk_invite_expiry_bounds
    check (expires_at > created_at and expires_at <= created_at + interval '30 days')
);

create index idx_registration_invites_created_by_at
  on public.registration_invites (created_by, created_at desc);

alter table public.registration_invites enable row level security;
revoke all on table public.registration_invites from public, anon, authenticated;

-- 4. Server-side rate limit events (zero client grants)
create table public.rate_limit_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null,
  created_at timestamptz not null default now()
);

create index idx_rate_limit_events_lookup
  on public.rate_limit_events (user_id, action, created_at desc);

alter table public.rate_limit_events enable row level security;
revoke all on table public.rate_limit_events from public, anon, authenticated;

-- 5. Dedicated membership authorization table (user can SELECT own row only; NO client writes)
create table public.memberships (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status public.membership_status not null default 'pending_onboarding',
  invite_id uuid references public.registration_invites (id) on delete set null,
  activated_at timestamptz,
  suspended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.memberships enable row level security;
revoke all on table public.memberships from public, anon, authenticated;
grant select on table public.memberships to authenticated;

create policy memberships_select_own
  on public.memberships
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create trigger trg_memberships_updated_at
  before update on public.memberships
  for each row execute function private.set_updated_at();

-- Internal authorization helper functions
create or replace function private.is_active_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.user_id = (select auth.uid())
      and m.status = 'active'
  );
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_roles ar
    where ar.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_email_confirmed(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    where u.id = p_user_id
      and u.email_confirmed_at is not null
  );
$$;

create or replace function private.is_valid_username(p_username text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    p_username is not null
    and p_username ~ '^[a-z0-9_]{3,30}$'
    and p_username not in (
      'admin', 'administrator', 'root', 'support', 'help', 'system',
      'namaz', 'namaztogether', 'moderator', 'mod', 'staff', 'official',
      'api', 'auth', 'login', 'register', 'invite', 'onboarding',
      'settings', 'privacy', 'terms', 'dashboard', 'community',
      'circles', 'challenges', 'qaza', 'analytics', 'calendar',
      'notifications', 'unauthorized', 'suspended'
    );
$$;

-- 6. User profiles (own active member read; narrow display_name/avatar_path update only)
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  display_name text not null,
  avatar_path text,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_profiles_username_valid check (private.is_valid_username(username)),
  constraint chk_profiles_display_name_len check (char_length(trim(display_name)) between 1 and 80),
  constraint chk_profiles_avatar_path
    check (avatar_path is null or avatar_path ~ ('^' || user_id::text || '/[a-zA-Z0-9._-]+$'))
);

alter table public.profiles enable row level security;
revoke all on table public.profiles from public, anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, avatar_path) on table public.profiles to authenticated;

create policy profiles_select_own_active
  on public.profiles
  for select
  to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_member()));

create policy profiles_update_own_active
  on public.profiles
  for update
  to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_member()))
  with check (user_id = (select auth.uid()) and (select private.is_active_member()));

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- 7. User settings (Lahore / Asia/Karachi / Karachi / Hanafi approved defaults)
create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  timezone text not null default 'Asia/Karachi',
  city text not null default 'Lahore, Pakistan',
  city_lat double precision default 31.5204,
  city_lng double precision default 74.3587,
  calculation_method public.calculation_method not null default 'Karachi',
  madhab public.madhab not null default 'Hanafi',
  theme public.theme_preference not null default 'system',
  reminder_preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint chk_user_settings_city_len check (char_length(trim(city)) between 1 and 120),
  constraint chk_user_settings_lat check (city_lat is null or (city_lat >= -90 and city_lat <= 90)),
  constraint chk_user_settings_lng check (city_lng is null or (city_lng >= -180 and city_lng <= 180))
);

alter table public.user_settings enable row level security;
revoke all on table public.user_settings from public, anon, authenticated;
grant select on table public.user_settings to authenticated;
grant update (timezone, city, city_lat, city_lng, calculation_method, madhab, theme, reminder_preferences)
  on table public.user_settings to authenticated;

create policy user_settings_select_own_active
  on public.user_settings
  for select
  to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_member()));

create policy user_settings_update_own_active
  on public.user_settings
  for update
  to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_member()))
  with check (user_id = (select auth.uid()) and (select private.is_active_member()));

create trigger trg_user_settings_timezone
  before insert or update of timezone on public.user_settings
  for each row execute function private.validate_timezone();

create trigger trg_user_settings_updated_at
  before update on public.user_settings
  for each row execute function private.set_updated_at();

-- 8. Granular privacy settings (all 6 consent flags FALSE by default)
create table public.privacy_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  directory_visible boolean not null default false,
  share_daily_count boolean not null default false,
  share_prayer_indicators boolean not null default false,
  share_weekly_summary boolean not null default false,
  share_monthly_summary boolean not null default false,
  share_current_streak boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.privacy_settings enable row level security;
revoke all on table public.privacy_settings from public, anon, authenticated;
grant select on table public.privacy_settings to authenticated;
grant update (
  directory_visible,
  share_daily_count,
  share_prayer_indicators,
  share_weekly_summary,
  share_monthly_summary,
  share_current_streak
) on table public.privacy_settings to authenticated;

create policy privacy_settings_select_own_active
  on public.privacy_settings
  for select
  to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_member()));

create policy privacy_settings_update_own_active
  on public.privacy_settings
  for update
  to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_member()))
  with check (user_id = (select auth.uid()) and (select private.is_active_member()));

create trigger trg_privacy_settings_updated_at
  before update on public.privacy_settings
  for each row execute function private.set_updated_at();

-- =============================================================================
-- SECURE RPCs (SECURITY DEFINER, empty search_path, explicit grants)
-- =============================================================================

-- Safe public check for invite_only vs open registration
create or replace function public.get_registration_mode()
returns public.registration_mode
language sql
stable
security definer
set search_path = ''
as $$
  select registration_mode
  from public.app_settings
  where key = 'global';
$$;

revoke all on function public.get_registration_mode() from public;
grant execute on function public.get_registration_mode() to anon, authenticated;

-- Account lifecycle state for authenticated user (used by route guards)
create or replace function public.get_my_account_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_confirmed boolean;
  v_status public.membership_status;
  v_is_admin boolean;
  v_mode public.registration_mode;
  v_has_profile boolean;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  v_confirmed := private.is_email_confirmed(v_uid);
  select m.status into v_status from public.memberships m where m.user_id = v_uid;
  v_is_admin := private.is_admin();
  select s.registration_mode into v_mode from public.app_settings s where s.key = 'global';
  select exists(select 1 from public.profiles p where p.user_id = v_uid) into v_has_profile;

  return jsonb_build_object(
    'user_id', v_uid,
    'email_confirmed', v_confirmed,
    'membership_status', v_status,
    'is_admin', v_is_admin,
    'registration_mode', v_mode,
    'has_profile', v_has_profile
  );
end;
$$;

revoke all on function public.get_my_account_state() from public, anon;
grant execute on function public.get_my_account_state() to authenticated;

-- Admin-only: issue single-use expiring 256-bit registration invite (rate limited: 20/day)
create or replace function public.issue_registration_invite(p_expires_in_hours integer default 168)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_recent_count integer;
  v_raw_token text;
  v_token_hash text;
  v_expires_at timestamptz;
  v_invite_id uuid;
begin
  if v_uid is null or not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_expires_in_hours is null or p_expires_in_hours < 1 or p_expires_in_hours > 720 then
    raise exception 'invalid_expiry_range' using errcode = '22023';
  end if;

  select count(*) into v_recent_count
  from public.registration_invites
  where created_by = v_uid
    and created_at > now() - interval '24 hours';

  if v_recent_count >= 20 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  -- 256-bit cryptographically random URL-safe base64url token
  v_raw_token := rtrim(
    replace(replace(encode(extensions.gen_random_bytes(32), 'base64'), '+', '-'), '/', '_'),
    '='
  );
  v_token_hash := encode(extensions.digest(convert_to(v_raw_token, 'utf8'), 'sha256'), 'hex');
  v_expires_at := now() + make_interval(hours => p_expires_in_hours);

  insert into public.registration_invites (token_hash, expires_at, created_by)
  values (v_token_hash, v_expires_at, v_uid)
  returning id into v_invite_id;

  return jsonb_build_object(
    'invite_id', v_invite_id,
    'token', v_raw_token,
    'expires_at', v_expires_at
  );
end;
$$;

revoke all on function public.issue_registration_invite(integer) from public, anon;
grant execute on function public.issue_registration_invite(integer) to authenticated;

-- Atomic single-use invite redemption (Email & Google OAuth enforce identical gate)
create or replace function public.redeem_registration_invite(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_existing_status public.membership_status;
  v_failed_attempts integer;
  v_clean_token text;
  v_token_hash text;
  v_invite_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if not private.is_email_confirmed(v_uid) then
    raise exception 'email_not_verified' using errcode = '42501';
  end if;

  -- Idempotent if caller already has a membership
  select status into v_existing_status
  from public.memberships
  where user_id = v_uid;

  if v_existing_status is not null then
    return jsonb_build_object('ok', true, 'status', v_existing_status, 'already_member', true);
  end if;

  -- Rate limit failed attempts (max 5 per hour per user)
  select count(*) into v_failed_attempts
  from public.rate_limit_events
  where user_id = v_uid
    and action = 'redeem_invite_failed'
    and created_at > now() - interval '1 hour';

  if v_failed_attempts >= 5 then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  v_clean_token := trim(coalesce(p_token, ''));
  if char_length(v_clean_token) < 16 or char_length(v_clean_token) > 128 then
    insert into public.rate_limit_events (user_id, action) values (v_uid, 'redeem_invite_failed');
    return jsonb_build_object('ok', false, 'error', 'invite_invalid');
  end if;

  v_token_hash := encode(extensions.digest(convert_to(v_clean_token, 'utf8'), 'sha256'), 'hex');

  -- Single atomic UPDATE: Postgres row lock guarantees only one concurrent caller can claim this invite
  update public.registration_invites
  set used_at = now(),
      used_by = v_uid
  where token_hash = v_token_hash
    and used_at is null
    and expires_at > now()
  returning id into v_invite_id;

  if v_invite_id is null then
    insert into public.rate_limit_events (user_id, action) values (v_uid, 'redeem_invite_failed');
    return jsonb_build_object('ok', false, 'error', 'invite_invalid');
  end if;

  insert into public.memberships (user_id, status, invite_id)
  values (v_uid, 'pending_onboarding', v_invite_id)
  on conflict (user_id) do nothing;

  return jsonb_build_object('ok', true, 'status', 'pending_onboarding', 'already_member', false);
end;
$$;

revoke all on function public.redeem_registration_invite(text) from public, anon;
grant execute on function public.redeem_registration_invite(text) to authenticated;

-- Open-registration path (only succeeds when admin enabled registration_mode = 'open')
create or replace function public.join_open_registration()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_mode public.registration_mode;
  v_existing public.membership_status;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if not private.is_email_confirmed(v_uid) then
    raise exception 'email_not_verified' using errcode = '42501';
  end if;

  select status into v_existing from public.memberships where user_id = v_uid;
  if v_existing is not null then
    return jsonb_build_object('status', v_existing, 'already_member', true);
  end if;

  select registration_mode into v_mode from public.app_settings where key = 'global';
  if v_mode <> 'open' then
    raise exception 'invite_required' using errcode = '42501';
  end if;

  insert into public.memberships (user_id, status)
  values (v_uid, 'pending_onboarding')
  on conflict (user_id) do nothing;

  return jsonb_build_object('status', 'pending_onboarding', 'already_member', false);
end;
$$;

revoke all on function public.join_open_registration() from public, anon;
grant execute on function public.join_open_registration() to authenticated;

-- Complete onboarding atomically (activates membership, creates profile/settings/all-off privacy)
create or replace function public.complete_onboarding(
  p_username text,
  p_display_name text,
  p_timezone text default 'Asia/Karachi',
  p_city text default 'Lahore, Pakistan',
  p_city_lat double precision default 31.5204,
  p_city_lng double precision default 74.3587,
  p_calculation_method public.calculation_method default 'Karachi',
  p_madhab public.madhab default 'Hanafi'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_status public.membership_status;
  v_norm_username text := lower(trim(coalesce(p_username, '')));
  v_clean_display text := trim(coalesce(p_display_name, ''));
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select status into v_status from public.memberships where user_id = v_uid for update;
  if v_status is null then
    raise exception 'invite_required' using errcode = '42501';
  end if;
  if v_status = 'suspended' or v_status = 'pending_deletion' then
    raise exception 'account_not_allowed' using errcode = '42501';
  end if;
  if v_status = 'active' then
    return jsonb_build_object('status', 'active', 'already_completed', true);
  end if;

  if not private.is_valid_username(v_norm_username) then
    raise exception 'invalid_username' using errcode = '22023';
  end if;

  if char_length(v_clean_display) < 1 or char_length(v_clean_display) > 80 then
    raise exception 'invalid_display_name' using errcode = '22023';
  end if;

  insert into public.profiles (user_id, username, display_name, onboarding_completed_at)
  values (v_uid, v_norm_username, v_clean_display, now());

  insert into public.user_settings (
    user_id, timezone, city, city_lat, city_lng, calculation_method, madhab
  )
  values (
    v_uid,
    coalesce(nullif(trim(p_timezone), ''), 'Asia/Karachi'),
    coalesce(nullif(trim(p_city), ''), 'Lahore, Pakistan'),
    p_city_lat,
    p_city_lng,
    coalesce(p_calculation_method, 'Karachi'),
    coalesce(p_madhab, 'Hanafi')
  );

  -- Privacy sharing strictly FALSE by default
  insert into public.privacy_settings (
    user_id,
    directory_visible,
    share_daily_count,
    share_prayer_indicators,
    share_weekly_summary,
    share_monthly_summary,
    share_current_streak
  )
  values (v_uid, false, false, false, false, false, false);

  update public.memberships
  set status = 'active',
      activated_at = now()
  where user_id = v_uid;

  return jsonb_build_object('status', 'active', 'username', v_norm_username);
exception
  when unique_violation then
    raise exception 'username_taken' using errcode = '23505';
end;
$$;

revoke all on function public.complete_onboarding(
  text, text, text, text, double precision, double precision, public.calculation_method, public.madhab
) from public, anon;
grant execute on function public.complete_onboarding(
  text, text, text, text, double precision, double precision, public.calculation_method, public.madhab
) to authenticated;

-- Controlled username update for active members (normalized lowercase + reserved check)
create or replace function public.set_my_username(p_username text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_norm text := lower(trim(coalesce(p_username, '')));
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if not private.is_valid_username(v_norm) then
    raise exception 'invalid_username' using errcode = '22023';
  end if;

  update public.profiles
  set username = v_norm
  where user_id = v_uid;

  return v_norm;
exception
  when unique_violation then
    raise exception 'username_taken' using errcode = '23505';
end;
$$;

revoke all on function public.set_my_username(text) from public, anon;
grant execute on function public.set_my_username(text) to authenticated;

-- Granular privacy update RPC
create or replace function public.set_my_privacy(
  p_directory_visible boolean,
  p_share_daily_count boolean,
  p_share_prayer_indicators boolean,
  p_share_weekly_summary boolean,
  p_share_monthly_summary boolean,
  p_share_current_streak boolean
)
returns public.privacy_settings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.privacy_settings;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.privacy_settings
  set directory_visible = coalesce(p_directory_visible, false),
      share_daily_count = coalesce(p_share_daily_count, false),
      share_prayer_indicators = coalesce(p_share_prayer_indicators, false),
      share_weekly_summary = coalesce(p_share_weekly_summary, false),
      share_monthly_summary = coalesce(p_share_monthly_summary, false),
      share_current_streak = coalesce(p_share_current_streak, false)
  where user_id = v_uid
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.set_my_privacy(boolean, boolean, boolean, boolean, boolean, boolean)
  from public, anon;
grant execute on function public.set_my_privacy(boolean, boolean, boolean, boolean, boolean, boolean)
  to authenticated;

-- Admin-only: toggle registration mode (invite_only <-> open)
create or replace function public.admin_set_registration_mode(p_mode public.registration_mode)
returns public.registration_mode
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.app_settings
  set registration_mode = p_mode,
      updated_by = v_uid
  where key = 'global';

  return p_mode;
end;
$$;

revoke all on function public.admin_set_registration_mode(public.registration_mode) from public, anon;
grant execute on function public.admin_set_registration_mode(public.registration_mode) to authenticated;

-- Admin-only: suspend or reactivate a member
create or replace function public.admin_set_membership_status(
  p_target_user_id uuid,
  p_status public.membership_status
)
returns public.membership_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_target_user_id = v_uid and p_status = 'suspended' then
    raise exception 'cannot_suspend_self' using errcode = '22023';
  end if;

  update public.memberships
  set status = p_status,
      suspended_at = case when p_status = 'suspended' then now() else null end
  where user_id = p_target_user_id;

  if not found then
    raise exception 'membership_not_found' using errcode = 'P0002';
  end if;

  return p_status;
end;
$$;

revoke all on function public.admin_set_membership_status(uuid, public.membership_status)
  from public, anon;
grant execute on function public.admin_set_membership_status(uuid, public.membership_status)
  to authenticated;

-- =============================================================================
-- PRIVATE AVATAR STORAGE BUCKET & POLICIES
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy avatars_select_own_active
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.is_active_member())
  );

create policy avatars_insert_own_active
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.is_active_member())
  );

create policy avatars_update_own_active
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.is_active_member())
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.is_active_member())
  );

create policy avatars_delete_own_active
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.is_active_member())
  );

