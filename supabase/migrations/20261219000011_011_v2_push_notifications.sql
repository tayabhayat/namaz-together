-- Migration 011: V2 Push Notifications, Granular Notification Preferences, Job Queue, Delivery Logs & Rollout Controls
-- Forward-only, additive, deny-by-default RLS.

-- 1. Rollout controls on public.app_settings (all safe defaults; push_scheduler_enabled starts FALSE until verified)
alter table public.app_settings
  add column if not exists pwa_install_prompts_enabled boolean not null default true,
  add column if not exists push_notifications_enabled boolean not null default true,
  add column if not exists push_scheduler_enabled boolean not null default false,
  add column if not exists circle_progress_v2_enabled boolean not null default true,
  add column if not exists friends_feed_enabled boolean not null default true,
  add column if not exists motivational_features_enabled boolean not null default true;

create or replace function public.get_feature_flags()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'pwa_install_prompts_enabled', a.pwa_install_prompts_enabled,
    'push_notifications_enabled', a.push_notifications_enabled,
    'push_scheduler_enabled', a.push_scheduler_enabled,
    'circle_progress_v2_enabled', a.circle_progress_v2_enabled,
    'friends_feed_enabled', a.friends_feed_enabled,
    'motivational_features_enabled', a.motivational_features_enabled
  )
  from public.app_settings a
  where a.key = 'global';
$$;

revoke all on function public.get_feature_flags() from public;
grant execute on function public.get_feature_flags() to anon, authenticated;

create or replace function public.admin_set_feature_flags(
  p_pwa_install_prompts_enabled boolean default null,
  p_push_notifications_enabled boolean default null,
  p_push_scheduler_enabled boolean default null,
  p_circle_progress_v2_enabled boolean default null,
  p_friends_feed_enabled boolean default null,
  p_motivational_features_enabled boolean default null
)
returns jsonb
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
  set
    pwa_install_prompts_enabled = coalesce(p_pwa_install_prompts_enabled, pwa_install_prompts_enabled),
    push_notifications_enabled = coalesce(p_push_notifications_enabled, push_notifications_enabled),
    push_scheduler_enabled = coalesce(p_push_scheduler_enabled, push_scheduler_enabled),
    circle_progress_v2_enabled = coalesce(p_circle_progress_v2_enabled, circle_progress_v2_enabled),
    friends_feed_enabled = coalesce(p_friends_feed_enabled, friends_feed_enabled),
    motivational_features_enabled = coalesce(p_motivational_features_enabled, motivational_features_enabled),
    updated_at = now()
  where key = 'global';

  insert into public.audit_logs (actor_id, action, metadata)
  values (
    v_uid,
    'admin_set_feature_flags',
    public.get_feature_flags()
  );

  return public.get_feature_flags();
end;
$$;

revoke all on function public.admin_set_feature_flags(boolean, boolean, boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.admin_set_feature_flags(boolean, boolean, boolean, boolean, boolean, boolean) to authenticated;

-- 2. Granular notification preferences (starts push_enabled = false by default)
create table public.notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  push_enabled boolean not null default false,
  prayers jsonb not null default '{"fajr":true,"dhuhr":true,"asr":true,"maghrib":true,"isha":true}'::jsonb,
  offset_minutes integer not null default 0 check (offset_minutes in (0, 5, 10, 15, 30)),
  follow_up_enabled boolean not null default false,
  follow_up_minutes integer not null default 30 check (follow_up_minutes in (15, 30, 45, 60)),
  daily_logging_reminder_enabled boolean not null default false,
  daily_logging_reminder_hour integer not null default 21 check (daily_logging_reminder_hour between 0 and 23),
  community_enabled boolean not null default true,
  milestones_enabled boolean not null default true,
  weekly_recap_enabled boolean not null default true,
  celebrations_enabled boolean not null default true,
  quiet_hours_enabled boolean not null default false,
  quiet_hours_start integer not null default 23 check (quiet_hours_start between 0 and 23),
  quiet_hours_end integer not null default 5 check (quiet_hours_end between 0 and 23),
  jobs_computed_through date,
  updated_at timestamptz not null default now()
);

create trigger trg_notification_preferences_updated_at
  before update on public.notification_preferences
  for each row execute function private.set_updated_at();

alter table public.notification_preferences enable row level security;
revoke all on table public.notification_preferences from public, anon, authenticated;

-- 3. Multi-device Web Push subscriptions (keys never exposed back to client lists)
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null check (char_length(endpoint) between 10 and 2048),
  p256dh text not null check (char_length(p256dh) between 10 and 512),
  auth text not null check (char_length(auth) between 8 and 256),
  device_label text not null default 'Browser' check (char_length(trim(device_label)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_success_at timestamptz,
  revoked_at timestamptz,
  unique (user_id, endpoint)
);

create index idx_push_subscriptions_active_user
  on public.push_subscriptions (user_id)
  where revoked_at is null;

create trigger trg_push_subscriptions_updated_at
  before update on public.push_subscriptions
  for each row execute function private.set_updated_at();

alter table public.push_subscriptions enable row level security;
revoke all on table public.push_subscriptions from public, anon, authenticated;

-- 4. Server-side notification job queue (service-role / Edge Function only)
create table public.notification_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  notification_type text not null check (
    notification_type in (
      'prayer_reminder',
      'prayer_followup',
      'daily_logging',
      'weekly_recap',
      'community_event',
      'milestone',
      'test'
    )
  ),
  prayer public.prayer_name,
  local_date date,
  scheduled_at timestamptz not null,
  deduplication_key text not null unique,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (
    status in ('pending', 'processing', 'sent', 'failed', 'expired', 'cancelled')
  ),
  attempt_count integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_notification_jobs_due
  on public.notification_jobs (next_attempt_at, scheduled_at)
  where status = 'pending';

create index idx_notification_jobs_user_pending
  on public.notification_jobs (user_id, scheduled_at)
  where status = 'pending';

alter table public.notification_jobs enable row level security;
revoke all on table public.notification_jobs from public, anon, authenticated;

-- 5. Sanitized push delivery logs (never stores full endpoint URLs or private prayer details)
create table public.notification_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.notification_jobs (id) on delete cascade,
  subscription_id uuid references public.push_subscriptions (id) on delete set null,
  delivery_status text not null check (
    delivery_status in ('sent', 'retry', 'failed', 'gone_revoked', 'expired')
  ),
  provider_status_code integer,
  provider_response_category text,
  attempted_at timestamptz not null default now()
);

create index idx_notification_delivery_logs_job
  on public.notification_delivery_logs (job_id, attempted_at desc);

alter table public.notification_delivery_logs enable row level security;
revoke all on table public.notification_delivery_logs from public, anon, authenticated;

-- 6. RPCs for Notification Preferences & Push Device Management (strictly auth.uid() scoped)
create or replace function public.get_my_notification_preferences()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.notification_preferences;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.notification_preferences (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  select * into v_row
  from public.notification_preferences
  where user_id = v_uid;

  return jsonb_build_object(
    'push_enabled', v_row.push_enabled,
    'prayers', v_row.prayers,
    'offset_minutes', v_row.offset_minutes,
    'follow_up_enabled', v_row.follow_up_enabled,
    'follow_up_minutes', v_row.follow_up_minutes,
    'daily_logging_reminder_enabled', v_row.daily_logging_reminder_enabled,
    'daily_logging_reminder_hour', v_row.daily_logging_reminder_hour,
    'community_enabled', v_row.community_enabled,
    'milestones_enabled', v_row.milestones_enabled,
    'weekly_recap_enabled', v_row.weekly_recap_enabled,
    'celebrations_enabled', v_row.celebrations_enabled,
    'quiet_hours_enabled', v_row.quiet_hours_enabled,
    'quiet_hours_start', v_row.quiet_hours_start,
    'quiet_hours_end', v_row.quiet_hours_end,
    'updated_at', v_row.updated_at
  );
end;
$$;

revoke all on function public.get_my_notification_preferences() from public, anon;
grant execute on function public.get_my_notification_preferences() to authenticated;

create or replace function public.update_my_notification_preferences(
  p_push_enabled boolean default null,
  p_prayers jsonb default null,
  p_offset_minutes integer default null,
  p_follow_up_enabled boolean default null,
  p_follow_up_minutes integer default null,
  p_daily_logging_reminder_enabled boolean default null,
  p_daily_logging_reminder_hour integer default null,
  p_community_enabled boolean default null,
  p_milestones_enabled boolean default null,
  p_weekly_recap_enabled boolean default null,
  p_celebrations_enabled boolean default null,
  p_quiet_hours_enabled boolean default null,
  p_quiet_hours_start integer default null,
  p_quiet_hours_end integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_prayers jsonb;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.notification_preferences (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  if p_prayers is not null then
    v_prayers := jsonb_build_object(
      'fajr', coalesce((p_prayers->>'fajr')::boolean, true),
      'dhuhr', coalesce((p_prayers->>'dhuhr')::boolean, true),
      'asr', coalesce((p_prayers->>'asr')::boolean, true),
      'maghrib', coalesce((p_prayers->>'maghrib')::boolean, true),
      'isha', coalesce((p_prayers->>'isha')::boolean, true)
    );
  end if;

  update public.notification_preferences
  set
    push_enabled = coalesce(p_push_enabled, push_enabled),
    prayers = coalesce(v_prayers, prayers),
    offset_minutes = coalesce(p_offset_minutes, offset_minutes),
    follow_up_enabled = coalesce(p_follow_up_enabled, follow_up_enabled),
    follow_up_minutes = coalesce(p_follow_up_minutes, follow_up_minutes),
    daily_logging_reminder_enabled = coalesce(p_daily_logging_reminder_enabled, daily_logging_reminder_enabled),
    daily_logging_reminder_hour = coalesce(p_daily_logging_reminder_hour, daily_logging_reminder_hour),
    community_enabled = coalesce(p_community_enabled, community_enabled),
    milestones_enabled = coalesce(p_milestones_enabled, milestones_enabled),
    weekly_recap_enabled = coalesce(p_weekly_recap_enabled, weekly_recap_enabled),
    celebrations_enabled = coalesce(p_celebrations_enabled, celebrations_enabled),
    quiet_hours_enabled = coalesce(p_quiet_hours_enabled, quiet_hours_enabled),
    quiet_hours_start = coalesce(p_quiet_hours_start, quiet_hours_start),
    quiet_hours_end = coalesce(p_quiet_hours_end, quiet_hours_end),
    jobs_computed_through = null
  where user_id = v_uid;

  -- Cancel pending scheduled prayer/logging jobs so updated preferences take effect immediately
  update public.notification_jobs
  set status = 'cancelled'
  where user_id = v_uid
    and status = 'pending'
    and notification_type in ('prayer_reminder', 'prayer_followup', 'daily_logging');

  return public.get_my_notification_preferences();
end;
$$;

revoke all on function public.update_my_notification_preferences(
  boolean, jsonb, integer, boolean, integer, boolean, integer, boolean, boolean, boolean, boolean, boolean, integer, integer
) from public, anon;
grant execute on function public.update_my_notification_preferences(
  boolean, jsonb, integer, boolean, integer, boolean, integer, boolean, boolean, boolean, boolean, boolean, integer, integer
) to authenticated;

-- Invalidate pending prayer jobs whenever user_settings (city, timezone, method, madhab) changes
create or replace function private.invalidate_push_jobs_on_settings_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.city_lat is distinct from old.city_lat
     or new.city_lng is distinct from old.city_lng
     or new.timezone is distinct from old.timezone
     or new.calculation_method is distinct from old.calculation_method
     or new.madhab is distinct from old.madhab then
    update public.notification_preferences
    set jobs_computed_through = null
    where user_id = new.user_id;

    update public.notification_jobs
    set status = 'cancelled'
    where user_id = new.user_id
      and status = 'pending'
      and notification_type in ('prayer_reminder', 'prayer_followup', 'daily_logging');
  end if;
  return new;
end;
$$;

create trigger trg_user_settings_invalidate_push_jobs
  after update on public.user_settings
  for each row execute function private.invalidate_push_jobs_on_settings_change();

create or replace function public.register_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_device_label text default 'Browser'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
  v_label text := left(coalesce(nullif(trim(p_device_label), ''), 'Browser'), 80);
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_endpoint is null or char_length(p_endpoint) < 10 or p_endpoint !~ '^https?://' then
    raise exception 'invalid_endpoint' using errcode = '22023';
  end if;

  -- Disassociate this endpoint from any prior account on the same device
  update public.push_subscriptions
  set revoked_at = now()
  where endpoint = p_endpoint
    and user_id <> v_uid
    and revoked_at is null;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, device_label, revoked_at)
  values (v_uid, p_endpoint, p_p256dh, p_auth, v_label, null)
  on conflict (user_id, endpoint) do update
  set
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    device_label = excluded.device_label,
    revoked_at = null,
    updated_at = now()
  returning id into v_id;

  insert into public.notification_preferences (user_id, push_enabled)
  values (v_uid, true)
  on conflict (user_id) do update
  set push_enabled = true, jobs_computed_through = null;

  return v_id;
end;
$$;

revoke all on function public.register_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.register_push_subscription(text, text, text, text) to authenticated;

create or replace function public.list_my_push_devices(p_current_endpoint text default null)
returns table (
  id uuid,
  device_label text,
  created_at timestamptz,
  last_success_at timestamptz,
  is_current boolean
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
  select
    ps.id,
    ps.device_label,
    ps.created_at,
    ps.last_success_at,
    (p_current_endpoint is not null and ps.endpoint = p_current_endpoint) as is_current
  from public.push_subscriptions ps
  where ps.user_id = v_uid
    and ps.revoked_at is null
  order by ps.created_at desc;
end;
$$;

revoke all on function public.list_my_push_devices(text) from public, anon;
grant execute on function public.list_my_push_devices(text) to authenticated;

create or replace function public.revoke_push_subscription(p_subscription_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_updated integer;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.push_subscriptions
  set revoked_at = now()
  where id = p_subscription_id
    and user_id = v_uid
    and revoked_at is null;

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

revoke all on function public.revoke_push_subscription(uuid) from public, anon;
grant execute on function public.revoke_push_subscription(uuid) to authenticated;

create or replace function public.revoke_my_push_by_endpoint(p_endpoint text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_updated integer;
begin
  if v_uid is null then
    return false;
  end if;

  update public.push_subscriptions
  set revoked_at = now()
  where user_id = v_uid
    and endpoint = p_endpoint
    and revoked_at is null;

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

revoke all on function public.revoke_my_push_by_endpoint(text) from public, anon;
grant execute on function public.revoke_my_push_by_endpoint(text) to authenticated;

-- 7. Atomic job claiming helper for the service-role Edge Function (NOT granted to authenticated/anon)
create or replace function private.claim_due_notification_jobs(p_limit integer default 50)
returns setof public.notification_jobs
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Expire stale pending jobs first
  update public.notification_jobs
  set status = 'expired'
  where status = 'pending'
    and expires_at <= now();

  -- Atomically claim due jobs using SKIP LOCKED
  return query
  with due as (
    select j.id
    from public.notification_jobs j
    join public.memberships m on m.user_id = j.user_id and m.status = 'active'
    where j.status = 'pending'
      and j.scheduled_at <= now()
      and j.next_attempt_at <= now()
      and j.expires_at > now()
    order by j.scheduled_at asc
    limit greatest(1, least(coalesce(p_limit, 50), 100))
    for update of j skip locked
  )
  update public.notification_jobs j
  set
    status = 'processing',
    claimed_at = now(),
    attempt_count = j.attempt_count + 1
  from due
  where j.id = due.id
  returning j.*;
end;
$$;

create or replace function public.claim_due_notification_jobs_srv(p_limit integer default 50)
returns setof public.notification_jobs
language sql
security definer
set search_path = ''
as $$
  select * from private.claim_due_notification_jobs(p_limit);
$$;

revoke all on function public.claim_due_notification_jobs_srv(integer) from public, anon, authenticated;
grant execute on function public.claim_due_notification_jobs_srv(integer) to service_role;
