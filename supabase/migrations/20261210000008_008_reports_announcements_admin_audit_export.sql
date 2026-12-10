-- Migration 008: Reports, Announcements, Audit Logs, Admin Operations, Data Export & Account Deletion Prep
-- Security invariants:
-- - Admins have ZERO access to raw prayer_logs or qaza_records.
-- - Audit logs NEVER record raw prayer data, invite tokens, or secrets.
-- - Invitation revocation supported cleanly for registration invites.
-- - Pending-deletion accounts immediately lose all active-member access.

create type public.report_status as enum ('open', 'reviewed', 'resolved', 'dismissed');

-- Add revoked_at to registration_invites so admins can revoke unused invites
alter table public.registration_invites
  add column if not exists revoked_at timestamptz;

-- Update redeem_registration_invite to honor revoked_at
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

  select status into v_existing_status from public.memberships where user_id = v_uid;
  if v_existing_status is not null then
    return jsonb_build_object('ok', true, 'status', v_existing_status, 'already_member', true);
  end if;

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

  update public.registration_invites
  set used_at = now(),
      used_by = v_uid
  where token_hash = v_token_hash
    and used_at is null
    and revoked_at is null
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

-- 1. Audit logs (server-written only; admin read via RPC; zero raw prayer data)
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (char_length(action) between 1 and 80),
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_audit_logs_created_desc on public.audit_logs (created_at desc);

alter table public.audit_logs enable row level security;
revoke all on table public.audit_logs from public, anon, authenticated;

-- 2. Announcements (authenticated active-member read; admin-only write)
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 120),
  body text not null check (char_length(trim(body)) between 3 and 2000),
  published_at timestamptz not null default now(),
  expires_at timestamptz,
  is_archived boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_announcements_published on public.announcements (published_at desc);

alter table public.announcements enable row level security;
revoke all on table public.announcements from public, anon, authenticated;

-- 3. Reports (member submission rate-limited; admin moderation queue)
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null,
  target_user_id uuid references auth.users (id) on delete set null,
  reason text not null check (char_length(trim(reason)) between 10 and 500),
  status public.report_status not null default 'open',
  resolution_note text not null default '' check (char_length(resolution_note) <= 500),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_reports_status_created on public.reports (status, created_at desc);

alter table public.reports enable row level security;
revoke all on table public.reports from public, anon, authenticated;

-- Enhance admin RPCs from 001 to write audit logs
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

  insert into public.audit_logs (actor_id, action, metadata)
  values (v_uid, 'set_registration_mode', jsonb_build_object('mode', p_mode));

  return p_mode;
end;
$$;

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

  insert into public.audit_logs (actor_id, action, target_id, metadata)
  values (v_uid, 'set_membership_status', p_target_user_id, jsonb_build_object('status', p_status));

  return p_status;
end;
$$;

-- Admin: list & revoke registration invites
create or replace function public.admin_list_registration_invites()
returns table (
  id uuid,
  expires_at timestamptz,
  used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select ri.id, ri.expires_at, ri.used_at, ri.revoked_at, ri.created_at
  from public.registration_invites ri
  order by ri.created_at desc
  limit 50;
end;
$$;

revoke all on function public.admin_list_registration_invites() from public, anon;
grant execute on function public.admin_list_registration_invites() to authenticated;

create or replace function public.admin_revoke_registration_invite(p_invite_id uuid)
returns boolean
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

  update public.registration_invites
  set revoked_at = now()
  where id = p_invite_id
    and used_at is null
    and revoked_at is null;

  if found then
    insert into public.audit_logs (actor_id, action, target_id)
    values (v_uid, 'revoke_registration_invite', p_invite_id);
    return true;
  end if;
  return false;
end;
$$;

revoke all on function public.admin_revoke_registration_invite(uuid) from public, anon;
grant execute on function public.admin_revoke_registration_invite(uuid) to authenticated;

-- Admin: aggregate metrics ONLY (ZERO raw prayer or Qaza data)
create or replace function public.admin_get_aggregate_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'registration_mode', (select registration_mode from public.app_settings where key = 'global'),
    'active_members', (select count(*)::int from public.memberships where status = 'active'),
    'pending_onboarding', (select count(*)::int from public.memberships where status = 'pending_onboarding'),
    'suspended_members', (select count(*)::int from public.memberships where status = 'suspended'),
    'open_reports', (select count(*)::int from public.reports where status = 'open'),
    'active_circles', (select count(*)::int from public.circles),
    'active_announcements', (
      select count(*)::int from public.announcements
      where is_archived = false and (expires_at is null or expires_at > now())
    )
  );
end;
$$;

revoke all on function public.admin_get_aggregate_metrics() from public, anon;
grant execute on function public.admin_get_aggregate_metrics() to authenticated;

-- Admin: list members (metadata only — no email, no prayer logs, no Qaza)
create or replace function public.admin_list_members(
  p_search text default null,
  p_limit integer default 50
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  status public.membership_status,
  is_admin boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_search text := nullif(trim(coalesce(p_search, '')), '');
begin
  if v_uid is null or not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select
    m.user_id,
    coalesce(p.username, '(pending_onboarding)') as username,
    coalesce(p.display_name, '(pending)') as display_name,
    m.status,
    exists (select 1 from public.admin_roles ar where ar.user_id = m.user_id) as is_admin,
    m.created_at
  from public.memberships m
  left join public.profiles p on p.user_id = m.user_id
  where v_search is null
     or p.username ilike ('%' || replace(replace(v_search, '%', '\%'), '_', '\_') || '%') escape '\'
     or p.display_name ilike ('%' || replace(replace(v_search, '%', '\%'), '_', '\_') || '%') escape '\'
  order by m.created_at desc
  limit v_limit;
end;
$$;

revoke all on function public.admin_list_members(text, integer) from public, anon;
grant execute on function public.admin_list_members(text, integer) to authenticated;

-- Announcements (member read + admin publish/archive)
create or replace function public.list_announcements()
returns table (
  id uuid,
  title text,
  body text,
  published_at timestamptz,
  expires_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select a.id, a.title, a.body, a.published_at, a.expires_at
  from public.announcements a
  where a.is_archived = false
    and (a.expires_at is null or a.expires_at > now())
  order by a.published_at desc
  limit 20;
end;
$$;

revoke all on function public.list_announcements() from public, anon;
grant execute on function public.list_announcements() to authenticated;

create or replace function public.admin_publish_announcement(
  p_title text,
  p_body text,
  p_expires_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
begin
  if v_uid is null or not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.announcements (title, body, expires_at, created_by)
  values (trim(p_title), trim(p_body), p_expires_at, v_uid)
  returning id into v_id;

  insert into public.audit_logs (actor_id, action, target_id, metadata)
  values (v_uid, 'publish_announcement', v_id, jsonb_build_object('title', trim(p_title)));

  return v_id;
end;
$$;

revoke all on function public.admin_publish_announcement(text, text, timestamptz) from public, anon;
grant execute on function public.admin_publish_announcement(text, text, timestamptz) to authenticated;

create or replace function public.admin_archive_announcement(p_id uuid)
returns boolean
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

  update public.announcements set is_archived = true where id = p_id;
  if found then
    insert into public.audit_logs (actor_id, action, target_id)
    values (v_uid, 'archive_announcement', p_id);
    return true;
  end if;
  return false;
end;
$$;

revoke all on function public.admin_archive_announcement(uuid) from public, anon;
grant execute on function public.admin_archive_announcement(uuid) to authenticated;

-- Reports (member submit rate-limited + admin queue & resolve)
create or replace function public.submit_report(
  p_target_username text,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_target_id uuid;
  v_recent integer;
  v_reason text := trim(coalesce(p_reason, ''));
  v_id uuid;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if char_length(v_reason) < 10 or char_length(v_reason) > 500 then
    raise exception 'invalid_report_reason' using errcode = '22023';
  end if;

  select p.user_id into v_target_id
  from public.profiles p
  where p.username = lower(trim(coalesce(p_target_username, '')));

  if v_target_id is null or v_target_id = v_uid then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  select count(*) into v_recent
  from public.reports
  where reporter_id = v_uid and created_at > now() - interval '24 hours';

  if v_recent >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  insert into public.reports (reporter_id, target_user_id, reason)
  values (v_uid, v_target_id, v_reason)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.submit_report(text, text) from public, anon;
grant execute on function public.submit_report(text, text) to authenticated;

create or replace function public.admin_list_reports(p_status public.report_status default null)
returns table (
  id uuid,
  reporter_username text,
  target_username text,
  target_user_id uuid,
  reason text,
  status public.report_status,
  resolution_note text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select
    r.id,
    coalesce(rp.username, '(deleted)') as reporter_username,
    coalesce(tp.username, '(deleted)') as target_username,
    r.target_user_id,
    r.reason,
    r.status,
    r.resolution_note,
    r.created_at
  from public.reports r
  left join public.profiles rp on rp.user_id = r.reporter_id
  left join public.profiles tp on tp.user_id = r.target_user_id
  where p_status is null or r.status = p_status
  order by r.created_at desc
  limit 50;
end;
$$;

revoke all on function public.admin_list_reports(public.report_status) from public, anon;
grant execute on function public.admin_list_reports(public.report_status) to authenticated;

create or replace function public.admin_resolve_report(
  p_report_id uuid,
  p_status public.report_status,
  p_resolution_note text default ''
)
returns boolean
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

  update public.reports
  set status = p_status,
      resolution_note = trim(coalesce(p_resolution_note, '')),
      reviewed_by = v_uid,
      reviewed_at = now()
  where id = p_report_id;

  if found then
    insert into public.audit_logs (actor_id, action, target_id, metadata)
    values (v_uid, 'resolve_report', p_report_id, jsonb_build_object('status', p_status));
    return true;
  end if;
  return false;
end;
$$;

revoke all on function public.admin_resolve_report(uuid, public.report_status, text) from public, anon;
grant execute on function public.admin_resolve_report(uuid, public.report_status, text) to authenticated;

create or replace function public.admin_list_audit_logs(p_limit integer default 30)
returns table (
  id uuid,
  actor_username text,
  action text,
  target_id uuid,
  metadata jsonb,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_limit integer := least(greatest(coalesce(p_limit, 30), 1), 100);
begin
  if v_uid is null or not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select
    al.id,
    coalesce(p.username, '(system)') as actor_username,
    al.action,
    al.target_id,
    al.metadata,
    al.created_at
  from public.audit_logs al
  left join public.profiles p on p.user_id = al.actor_id
  order by al.created_at desc
  limit v_limit;
end;
$$;

revoke all on function public.admin_list_audit_logs(integer) from public, anon;
grant execute on function public.admin_list_audit_logs(integer) to authenticated;

-- Personal data export (caller's own data ONLY)
create or replace function public.export_my_data()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'exported_at', now(),
    'profile', (
      select jsonb_build_object(
        'username', p.username,
        'display_name', p.display_name,
        'created_at', p.created_at
      ) from public.profiles p where p.user_id = v_uid
    ),
    'settings', (
      select jsonb_build_object(
        'timezone', us.timezone,
        'city', us.city,
        'calculation_method', us.calculation_method,
        'madhab', us.madhab,
        'theme', us.theme
      ) from public.user_settings us where us.user_id = v_uid
    ),
    'privacy', (
      select jsonb_build_object(
        'directory_visible', ps.directory_visible,
        'share_daily_count', ps.share_daily_count,
        'share_prayer_indicators', ps.share_prayer_indicators,
        'share_weekly_summary', ps.share_weekly_summary,
        'share_monthly_summary', ps.share_monthly_summary,
        'share_current_streak', ps.share_current_streak
      ) from public.privacy_settings ps where ps.user_id = v_uid
    ),
    'prayer_logs', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'local_date', pl.local_date,
          'prayer', pl.prayer,
          'status', pl.status,
          'timezone_at_entry', pl.timezone_at_entry,
          'updated_at', pl.updated_at
        ) order by pl.local_date desc, pl.prayer asc
      ) from public.prayer_logs pl where pl.user_id = v_uid
    ), '[]'::jsonb),
    'qaza_records', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', q.id,
          'prayer', q.prayer,
          'original_date', q.original_date,
          'completed_at', q.completed_at,
          'note', q.note,
          'created_at', q.created_at
        ) order by q.created_at desc
      ) from public.qaza_records q where q.user_id = v_uid
    ), '[]'::jsonb),
    'circles', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'name', c.name,
          'role', cm.role,
          'share_progress', cm.share_progress,
          'joined_at', cm.joined_at
        ) order by c.name asc
      )
      from public.circle_members cm
      join public.circles c on c.id = cm.circle_id
      where cm.user_id = v_uid
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

-- Verified account deletion preparation & data cleanup (called by user or delete-account Edge Function)
-- Immediately flips membership to 'pending_deletion' (revoking all active access), checks owned circles,
-- deletes all owned domain records, and returns avatar_path for Storage + auth.users cleanup.
create or replace function public.request_account_deletion(
  p_delete_owned_circles boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_owned_shared_circles integer;
  v_avatar_path text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  -- Check if user owns circles with other members
  select count(*)::int into v_owned_shared_circles
  from public.circles c
  where c.owner_id = v_uid
    and exists (
      select 1 from public.circle_members cm
      where cm.circle_id = c.id and cm.user_id <> v_uid
    );

  if v_owned_shared_circles > 0 and not coalesce(p_delete_owned_circles, false) then
    raise exception 'owned_circles_require_disposition' using errcode = 'P0001';
  end if;

  -- Immediately revoke active access
  update public.memberships
  set status = 'pending_deletion'
  where user_id = v_uid;

  select avatar_path into v_avatar_path from public.profiles where user_id = v_uid;

  -- Clean up all owned domain records explicitly
  delete from public.circles where owner_id = v_uid;
  delete from public.circle_members where user_id = v_uid;
  delete from public.challenge_members where user_id = v_uid;
  delete from public.follows where follower_id = v_uid or followed_id = v_uid;
  delete from public.blocks where blocker_id = v_uid or blocked_id = v_uid;
  delete from public.reactions where sender_id = v_uid or recipient_id = v_uid;
  delete from public.notifications where user_id = v_uid;
  delete from public.qaza_records where user_id = v_uid;
  delete from public.prayer_logs where user_id = v_uid;
  delete from public.privacy_settings where user_id = v_uid;
  delete from public.user_settings where user_id = v_uid;
  delete from public.profiles where user_id = v_uid;

  return jsonb_build_object(
    'status', 'pending_deletion',
    'avatar_path', v_avatar_path
  );
end;
$$;

revoke all on function public.request_account_deletion(boolean) from public, anon;
grant execute on function public.request_account_deletion(boolean) to authenticated;

