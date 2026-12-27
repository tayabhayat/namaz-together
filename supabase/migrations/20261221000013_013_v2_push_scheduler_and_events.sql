-- Migration 013: V2 Push Scheduler (pg_cron + pg_net), Event Push Enqueueing, Weekly Recap Jobs &
-- Delivery-History Retention. Forward-only, additive, deny-by-default.

-- 1. Scheduler extensions (Supabase free tier: pg_cron + pg_net are available)
do $$
begin
  execute 'create extension if not exists pg_cron';
exception
  when others then
    raise notice 'pg_cron unavailable: %', sqlerrm;
end;
$$;

do $$
begin
  execute 'create extension if not exists pg_net';
exception
  when others then
    raise notice 'pg_net unavailable: %', sqlerrm;
end;
$$;

-- 2. Protected dispatch tick.
--    Reads the cron secret from Supabase Vault (never stored in this repository) and calls the
--    push-dispatch Edge Function. If the secret or the Edge Function URL is missing, it does nothing.
create or replace function private.run_push_dispatch_tick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
  v_url text;
  v_schema text;
begin
  select decrypted_secret
  into v_secret
  from vault.decrypted_secrets
  where name = 'push_cron_secret'
  limit 1;

  select decrypted_secret
  into v_url
  from vault.decrypted_secrets
  where name = 'push_dispatch_url'
  limit 1;

  if v_secret is null or v_url is null then
    return;
  end if;

  -- pg_net can live in the "net" or "extensions" schema depending on the project version.
  select n.nspname
  into v_schema
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where p.proname = 'http_post'
  limit 1;

  if v_schema is null then
    return;
  end if;

  execute format(
    'select %I.http_post(url := $1, headers := $2, body := $3, timeout_milliseconds := $4)',
    v_schema
  )
  using
    v_url,
    jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    '{"action":"sync_and_dispatch"}'::jsonb,
    25000;
exception
  when others then
    -- Never let a transport failure break the schedule; the next tick retries.
    raise notice 'push dispatch tick failed: %', sqlerrm;
end;
$$;

revoke all on function private.run_push_dispatch_tick() from public, anon, authenticated;

-- 3. Retention: remove old job + delivery history daily (keeps free-tier storage bounded)
create or replace function private.purge_notification_history()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notification_delivery_logs
  where attempted_at < now() - interval '30 days';

  delete from public.notification_jobs
  where created_at < now() - interval '30 days'
    and status in ('sent', 'failed', 'expired', 'cancelled');

  delete from public.rate_limit_events
  where created_at < now() - interval '7 days';
end;
$$;

revoke all on function private.purge_notification_history() from public, anon, authenticated;

-- 4. Schedule both jobs (re-running updates the existing job by name)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'namaz-push-dispatch',
      '* * * * *',
      $job$select private.run_push_dispatch_tick();$job$
    );

    perform cron.schedule(
      'namaz-notification-retention',
      '15 3 * * *',
      $job$select private.purge_notification_history();$job$
    );
  end if;
exception
  when others then
    raise notice 'cron scheduling skipped: %', sqlerrm;
end;
$$;

-- 5. Enqueue a push job for any in-app notification when the user has push enabled
create or replace function private.enqueue_push_for_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pref public.notification_preferences;
  v_type text;
begin
  select * into v_pref
  from public.notification_preferences
  where user_id = new.user_id;

  if not found or not v_pref.push_enabled then
    return new;
  end if;

  if new.kind = 'milestone' then
    if not v_pref.milestones_enabled then
      return new;
    end if;
    v_type := 'milestone';
  else
    if not v_pref.community_enabled then
      return new;
    end if;
    v_type := 'community_event';
  end if;

  if not exists (
    select 1 from public.push_subscriptions ps
    where ps.user_id = new.user_id and ps.revoked_at is null
  ) then
    return new;
  end if;

  insert into public.notification_jobs (
    user_id,
    notification_type,
    scheduled_at,
    deduplication_key,
    payload,
    expires_at
  )
  values (
    new.user_id,
    v_type,
    now(),
    'notif:' || new.id::text,
    jsonb_build_object(
      'title', new.title,
      'body', new.body,
      'url', coalesce(nullif(new.link_path, ''), '/notifications'),
      'tag', 'notif-' || new.kind
    ),
    now() + interval '2 hours'
  )
  on conflict (deduplication_key) do nothing;

  return new;
end;
$$;

revoke all on function private.enqueue_push_for_notification() from public, anon, authenticated;

create trigger trg_notifications_enqueue_push
  after insert on public.notifications
  for each row execute function private.enqueue_push_for_notification();

-- 6. Followers: create an in-app notification (and therefore a push) when someone follows you
create or replace function private.notify_on_new_follower()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  if private.is_blocked_between(new.follower_id, new.followed_id) then
    return new;
  end if;

  select coalesce(nullif(trim(display_name), ''), username)
  into v_name
  from public.profiles
  where user_id = new.follower_id;

  if v_name is null then
    return new;
  end if;

  insert into public.notifications (user_id, kind, title, body, link_path)
  values (
    new.followed_id,
    'follow',
    'New friend request',
    left(v_name, 40) || ' started following your progress.',
    '/community'
  );

  return new;
exception
  when others then
    return new;
end;
$$;

revoke all on function private.notify_on_new_follower() from public, anon, authenticated;

create trigger trg_follows_notify
  after insert on public.follows
  for each row execute function private.notify_on_new_follower();

-- 7. Announcements: broadcast to members who explicitly enabled community pushes
create or replace function private.enqueue_push_for_announcement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_archived then
    return new;
  end if;

  insert into public.notification_jobs (
    user_id,
    notification_type,
    scheduled_at,
    deduplication_key,
    payload,
    expires_at
  )
  select
    np.user_id,
    'community_event',
    now(),
    'announcement:' || new.id::text || ':' || np.user_id::text,
    jsonb_build_object(
      'title', left(new.title, 120),
      'body', left(new.body, 180),
      'url', '/notifications',
      'tag', 'announcement'
    ),
    now() + interval '12 hours'
  from public.notification_preferences np
  join public.memberships m on m.user_id = np.user_id and m.status = 'active'
  where np.push_enabled
    and np.community_enabled
    and exists (
      select 1 from public.push_subscriptions ps
      where ps.user_id = np.user_id and ps.revoked_at is null
    )
  on conflict (deduplication_key) do nothing;

  return new;
exception
  when others then
    return new;
end;
$$;

revoke all on function private.enqueue_push_for_announcement() from public, anon, authenticated;

create trigger trg_announcements_enqueue_push
  after insert on public.announcements
  for each row execute function private.enqueue_push_for_announcement();

-- 8. Milestones: queue a private congratulation push when a milestone is newly recorded
create or replace function private.enqueue_push_for_milestone(
  p_user_id uuid,
  p_key text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pref public.notification_preferences;
  v_title text;
begin
  select * into v_pref from public.notification_preferences where user_id = p_user_id;
  if not found or not v_pref.push_enabled or not v_pref.milestones_enabled then
    return;
  end if;

  if not exists (
    select 1 from public.push_subscriptions ps
    where ps.user_id = p_user_id and ps.revoked_at is null
  ) then
    return;
  end if;

  v_title := case p_key
    when 'first_prayer' then 'First prayer recorded'
    when 'first_completed_day' then 'First full day completed'
    when 'streak_3' then '3-day consistency'
    when 'streak_7' then '7-day consistency'
    when 'streak_14' then '14-day consistency'
    when 'streak_30' then '30-day consistency'
    when 'prayers_50' then '50 prayers completed'
    when 'prayers_100' then '100 prayers completed'
    else 'New milestone'
  end;

  insert into public.notification_jobs (
    user_id,
    notification_type,
    scheduled_at,
    deduplication_key,
    payload,
    expires_at
  )
  values (
    p_user_id,
    'milestone',
    now(),
    'milestone:' || p_user_id::text || ':' || p_key,
    jsonb_build_object(
      'title', v_title,
      'body', 'A private milestone recorded on your account. Open Progress to see it.',
      'url', '/calendar',
      'tag', 'milestone-' || p_key
    ),
    now() + interval '6 hours'
  )
  on conflict (deduplication_key) do nothing;
end;
$$;

revoke all on function private.enqueue_push_for_milestone(uuid, text) from public, anon, authenticated;

-- 9. record_my_milestones: enqueue pushes only for milestones that were actually new
create or replace function public.record_my_milestones(p_keys text[])
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_key text;
  v_newly_unlocked text[] := array[]::text[];
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_keys is null then
    return v_newly_unlocked;
  end if;

  foreach v_key in array p_keys loop
    if v_key in (
      'first_prayer',
      'first_completed_day',
      'streak_3',
      'streak_7',
      'streak_14',
      'streak_30',
      'prayers_50',
      'prayers_100'
    ) then
      insert into public.user_milestones (user_id, milestone_key)
      values (v_uid, v_key)
      on conflict (user_id, milestone_key) do nothing;

      if found then
        v_newly_unlocked := array_append(v_newly_unlocked, v_key);
        perform private.enqueue_push_for_milestone(v_uid, v_key);
      end if;
    end if;
  end loop;

  return v_newly_unlocked;
end;
$$;

revoke all on function public.record_my_milestones(text[]) from public, anon;
grant execute on function public.record_my_milestones(text[]) to authenticated;

-- 10. Recalculate queued reminders immediately when preferences or settings change
create or replace function public.recalculate_my_push_jobs()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.notification_preferences
  set jobs_computed_through = null
  where user_id = v_uid;

  update public.notification_jobs
  set status = 'cancelled'
  where user_id = v_uid
    and status = 'pending'
    and notification_type in ('prayer_reminder', 'prayer_followup', 'daily_logging');

  return true;
end;
$$;

revoke all on function public.recalculate_my_push_jobs() from public, anon;
grant execute on function public.recalculate_my_push_jobs() to authenticated;
