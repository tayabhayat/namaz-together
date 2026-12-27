-- Migration 012: V2 Circle-Specific Granular Consent, Reusable Circle Invites, Friends Activity Feed,
-- Mark-Day-Excused Helper, User Milestones & Account Deletion Cleanup

-- 1. Circle-specific granular consent (completely independent of global directory_visible/privacy_settings)
alter table public.circle_members
  add column if not exists share_daily_count boolean not null default false,
  add column if not exists share_prayer_indicators boolean not null default false,
  add column if not exists share_weekly_summary boolean not null default false,
  add column if not exists share_monthly_summary boolean not null default false,
  add column if not exists share_current_streak boolean not null default false;

-- Preserve existing members' choices without expanding permissions:
-- Only copy flags that were already enabled in privacy_settings when share_progress = true.
update public.circle_members cm
set
  share_daily_count = coalesce(ps.share_daily_count, false),
  share_prayer_indicators = coalesce(ps.share_prayer_indicators, false),
  share_weekly_summary = coalesce(ps.share_weekly_summary, false),
  share_monthly_summary = coalesce(ps.share_monthly_summary, false),
  share_current_streak = coalesce(ps.share_current_streak, false)
from public.privacy_settings ps
where ps.user_id = cm.user_id
  and cm.share_progress = true;

-- 2. Reusable / expiring / revocable circle invites
alter table public.circle_invites
  add column if not exists max_uses integer not null default 1 check (max_uses between 1 and 50),
  add column if not exists use_count integer not null default 0 check (use_count >= 0);

-- Private helper: build shared progress for a circle member using ONLY circle_members' own consent flags
create or replace function private.build_circle_member_progress(
  p_target_id uuid,
  p_local_date date,
  p_share_daily_count boolean,
  p_share_prayer_indicators boolean,
  p_share_weekly_summary boolean,
  p_share_monthly_summary boolean,
  p_share_current_streak boolean
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_daily_count integer;
  v_completed_prayers text[];
  v_weekly_total integer;
  v_monthly_total integer;
  v_streak integer;
  v_result jsonb := '{}'::jsonb;
begin
  if p_share_daily_count then
    select count(*)::int into v_daily_count
    from public.prayer_logs pl
    where pl.user_id = p_target_id
      and pl.local_date = p_local_date
      and pl.status = 'prayed';
    v_result := v_result || jsonb_build_object('daily_completed_count', coalesce(v_daily_count, 0));
  end if;

  if p_share_prayer_indicators then
    select coalesce(array_agg(pl.prayer::text order by pl.prayer), array[]::text[])
    into v_completed_prayers
    from public.prayer_logs pl
    where pl.user_id = p_target_id
      and pl.local_date = p_local_date
      and pl.status = 'prayed';
    v_result := v_result || jsonb_build_object('completed_prayers', to_jsonb(v_completed_prayers));
  end if;

  if p_share_weekly_summary then
    select count(*)::int into v_weekly_total
    from public.prayer_logs pl
    where pl.user_id = p_target_id
      and pl.local_date >= (p_local_date - 6)
      and pl.local_date <= p_local_date
      and pl.status = 'prayed';
    v_result := v_result || jsonb_build_object('weekly_completed_total', coalesce(v_weekly_total, 0));
  end if;

  if p_share_monthly_summary then
    select count(*)::int into v_monthly_total
    from public.prayer_logs pl
    where pl.user_id = p_target_id
      and pl.local_date >= (p_local_date - 29)
      and pl.local_date <= p_local_date
      and pl.status = 'prayed';
    v_result := v_result || jsonb_build_object('monthly_completed_total', coalesce(v_monthly_total, 0));
  end if;

  if p_share_current_streak then
    v_streak := private.compute_member_current_streak(p_target_id, p_local_date);
    v_result := v_result || jsonb_build_object('current_streak', v_streak);
  end if;

  return v_result;
end;
$$;

-- Granular circle sharing setter
create or replace function public.set_my_circle_sharing_v2(
  p_circle_id uuid,
  p_share_daily_count boolean default false,
  p_share_prayer_indicators boolean default false,
  p_share_weekly_summary boolean default false,
  p_share_monthly_summary boolean default false,
  p_share_current_streak boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_any boolean := coalesce(p_share_daily_count, false)
    or coalesce(p_share_prayer_indicators, false)
    or coalesce(p_share_weekly_summary, false)
    or coalesce(p_share_monthly_summary, false)
    or coalesce(p_share_current_streak, false);
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.circle_members
  set
    share_progress = v_any,
    share_daily_count = coalesce(p_share_daily_count, false),
    share_prayer_indicators = coalesce(p_share_prayer_indicators, false),
    share_weekly_summary = coalesce(p_share_weekly_summary, false),
    share_monthly_summary = coalesce(p_share_monthly_summary, false),
    share_current_streak = coalesce(p_share_current_streak, false)
  where circle_id = p_circle_id
    and user_id = v_uid;

  if not found then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'share_progress', v_any,
    'share_daily_count', coalesce(p_share_daily_count, false),
    'share_prayer_indicators', coalesce(p_share_prayer_indicators, false),
    'share_weekly_summary', coalesce(p_share_weekly_summary, false),
    'share_monthly_summary', coalesce(p_share_monthly_summary, false),
    'share_current_streak', coalesce(p_share_current_streak, false)
  );
end;
$$;

revoke all on function public.set_my_circle_sharing_v2(uuid, boolean, boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.set_my_circle_sharing_v2(uuid, boolean, boolean, boolean, boolean, boolean) to authenticated;

-- Upgrade list_circle_progress to use circle_members' own granular flags (independent of global privacy_settings)
create or replace function public.list_circle_progress(
  p_circle_id uuid,
  p_local_date date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_circle public.circles;
  v_my_member public.circle_members;
  v_members jsonb;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_my_member
  from public.circle_members
  where circle_id = p_circle_id and user_id = v_uid;

  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_circle from public.circles where id = p_circle_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'username', p.username,
        'display_name', p.display_name,
        'avatar_path', p.avatar_path,
        'role', cm.role,
        'is_self', (cm.user_id = v_uid),
        'circle_sharing_enabled', (
          cm.share_daily_count
          or cm.share_prayer_indicators
          or cm.share_weekly_summary
          or cm.share_monthly_summary
          or cm.share_current_streak
        ),
        'sharing_flags', jsonb_build_object(
          'share_daily_count', cm.share_daily_count,
          'share_prayer_indicators', cm.share_prayer_indicators,
          'share_weekly_summary', cm.share_weekly_summary,
          'share_monthly_summary', cm.share_monthly_summary,
          'share_current_streak', cm.share_current_streak
        ),
        'shared_progress', private.build_circle_member_progress(
          cm.user_id,
          p_local_date,
          cm.share_daily_count,
          cm.share_prayer_indicators,
          cm.share_weekly_summary,
          cm.share_monthly_summary,
          cm.share_current_streak
        )
      )
      order by lower(p.display_name) asc, p.username asc
    ),
    '[]'::jsonb
  )
  into v_members
  from public.circle_members cm
  join public.profiles p on p.user_id = cm.user_id
  join public.memberships m on m.user_id = cm.user_id and m.status = 'active'
  where cm.circle_id = p_circle_id
    and (cm.user_id = v_uid or not private.is_blocked_between(v_uid, cm.user_id));

  return jsonb_build_object(
    'id', v_circle.id,
    'name', v_circle.name,
    'description', v_circle.description,
    'my_role', v_my_member.role,
    'my_share_progress', (
      v_my_member.share_daily_count
      or v_my_member.share_prayer_indicators
      or v_my_member.share_weekly_summary
      or v_my_member.share_monthly_summary
      or v_my_member.share_current_streak
    ),
    'my_sharing_flags', jsonb_build_object(
      'share_daily_count', v_my_member.share_daily_count,
      'share_prayer_indicators', v_my_member.share_prayer_indicators,
      'share_weekly_summary', v_my_member.share_weekly_summary,
      'share_monthly_summary', v_my_member.share_monthly_summary,
      'share_current_streak', v_my_member.share_current_streak
    ),
    'members', v_members
  );
end;
$$;

-- Reusable/single-use circle invite issuance
create or replace function public.issue_circle_invite_v2(
  p_circle_id uuid,
  p_expires_in_hours integer default 168,
  p_max_uses integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_is_owner boolean;
  v_raw_token text;
  v_token_hash text;
  v_expires_at timestamptz;
  v_id uuid;
  v_max_uses integer := greatest(1, least(coalesce(p_max_uses, 1), 50));
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.circle_members
    where circle_id = p_circle_id and user_id = v_uid and role = 'owner'
  ) into v_is_owner;

  if not v_is_owner then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_expires_in_hours is null or p_expires_in_hours < 1 or p_expires_in_hours > 720 then
    raise exception 'invalid_expiry' using errcode = '22023';
  end if;

  v_raw_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_token_hash := encode(extensions.digest(v_raw_token, 'sha256'), 'hex');
  v_expires_at := now() + make_interval(hours => p_expires_in_hours);

  insert into public.circle_invites (circle_id, token_hash, expires_at, created_by, max_uses, use_count)
  values (p_circle_id, v_token_hash, v_expires_at, v_uid, v_max_uses, 0)
  returning id into v_id;

  return jsonb_build_object(
    'id', v_id,
    'token', v_raw_token,
    'expires_at', v_expires_at,
    'max_uses', v_max_uses
  );
end;
$$;

revoke all on function public.issue_circle_invite_v2(uuid, integer, integer) from public, anon;
grant execute on function public.issue_circle_invite_v2(uuid, integer, integer) to authenticated;

-- Join circle with optional explicit circle-specific sharing flags (all false by default)
create or replace function public.join_circle_with_invite_v2(
  p_token text,
  p_share_daily_count boolean default false,
  p_share_prayer_indicators boolean default false,
  p_share_weekly_summary boolean default false,
  p_share_monthly_summary boolean default false,
  p_share_current_streak boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_token_hash text;
  v_inv public.circle_invites;
  v_circle public.circles;
  v_any boolean := coalesce(p_share_daily_count, false)
    or coalesce(p_share_prayer_indicators, false)
    or coalesce(p_share_weekly_summary, false)
    or coalesce(p_share_monthly_summary, false)
    or coalesce(p_share_current_streak, false);
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_token is null or char_length(trim(p_token)) < 16 then
    raise exception 'invalid_invite' using errcode = '22023';
  end if;

  v_token_hash := encode(extensions.digest(trim(p_token), 'sha256'), 'hex');

  select * into v_inv
  from public.circle_invites
  where token_hash = v_token_hash
  for update;

  if not found
     or v_inv.revoked_at is not null
     or v_inv.expires_at <= now()
     or v_inv.use_count >= v_inv.max_uses
     or (v_inv.max_uses = 1 and v_inv.used_at is not null) then
    raise exception 'invalid_or_expired_invite' using errcode = 'P0001';
  end if;

  select * into v_circle from public.circles where id = v_inv.circle_id;
  if not found then
    raise exception 'circle_not_found' using errcode = 'P0001';
  end if;

  if private.is_blocked_between(v_uid, v_circle.owner_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.circle_members (
    circle_id,
    user_id,
    role,
    share_progress,
    share_daily_count,
    share_prayer_indicators,
    share_weekly_summary,
    share_monthly_summary,
    share_current_streak
  )
  values (
    v_inv.circle_id,
    v_uid,
    'member',
    v_any,
    coalesce(p_share_daily_count, false),
    coalesce(p_share_prayer_indicators, false),
    coalesce(p_share_weekly_summary, false),
    coalesce(p_share_monthly_summary, false),
    coalesce(p_share_current_streak, false)
  )
  on conflict (circle_id, user_id) do nothing;

  update public.circle_invites
  set
    use_count = use_count + 1,
    used_at = case when use_count + 1 >= max_uses then now() else used_at end,
    used_by = case when max_uses = 1 then v_uid else used_by end
  where id = v_inv.id;

  return jsonb_build_object(
    'circle_id', v_circle.id,
    'circle_name', v_circle.name
  );
end;
$$;

revoke all on function public.join_circle_with_invite_v2(text, boolean, boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.join_circle_with_invite_v2(text, boolean, boolean, boolean, boolean, boolean) to authenticated;

-- 3. Friends activity feed (followed active members who opted into sharing; never exposes missed/excused/denominators)
create or replace function public.list_friends_activity_feed(
  p_local_date date,
  p_limit integer default 20,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_items jsonb;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select coalesce(
    jsonb_agg(item order by item->>'display_name' asc, item->>'username' asc),
    '[]'::jsonb
  )
  into v_items
  from (
    select jsonb_build_object(
      'username', p.username,
      'display_name', p.display_name,
      'avatar_path', p.avatar_path,
      'shared_progress', private.build_authorized_progress(p.user_id, p_local_date)
    ) as item
    from public.follows f
    join public.profiles p on p.user_id = f.followed_id
    join public.memberships m on m.user_id = p.user_id and m.status = 'active'
    join public.privacy_settings ps on ps.user_id = p.user_id
    where f.follower_id = v_uid
      and not private.is_blocked_between(v_uid, p.user_id)
      and (
        ps.share_daily_count
        or ps.share_prayer_indicators
        or ps.share_weekly_summary
        or ps.share_monthly_summary
        or ps.share_current_streak
      )
    order by lower(p.display_name) asc, p.username asc
    limit greatest(1, least(coalesce(p_limit, 20), 50))
    offset greatest(0, coalesce(p_offset, 0))
  ) sub;

  return v_items;
end;
$$;

revoke all on function public.list_friends_activity_feed(date, integer, integer) from public, anon;
grant execute on function public.list_friends_activity_feed(date, integer, integer) to authenticated;

-- 4. Deliberate "Mark day as excused" helper (does not overwrite prayed/missed unless explicitly requested)
create or replace function public.mark_day_excused(
  p_local_date date,
  p_overwrite_existing boolean default false
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_tz text;
  v_today date;
  v_prayer public.prayer_name;
  v_count integer := 0;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select timezone into v_tz from public.user_settings where user_id = v_uid;
  v_tz := coalesce(nullif(v_tz, ''), 'Asia/Karachi');
  v_today := (now() at time zone v_tz)::date;

  if p_local_date > v_today then
    raise exception 'future_date_not_allowed' using errcode = '22023';
  end if;

  foreach v_prayer in array array['fajr','dhuhr','asr','maghrib','isha']::public.prayer_name[] loop
    if coalesce(p_overwrite_existing, false) then
      insert into public.prayer_logs (user_id, local_date, prayer, status, timezone_at_entry)
      values (v_uid, p_local_date, v_prayer, 'excused', v_tz)
      on conflict (user_id, local_date, prayer) do update
      set status = 'excused', timezone_at_entry = excluded.timezone_at_entry, updated_at = now();
      v_count := v_count + 1;
    else
      insert into public.prayer_logs (user_id, local_date, prayer, status, timezone_at_entry)
      values (v_uid, p_local_date, v_prayer, 'excused', v_tz)
      on conflict (user_id, local_date, prayer) do nothing;
      if found then
        v_count := v_count + 1;
      end if;
    end if;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.mark_day_excused(date, boolean) from public, anon;
grant execute on function public.mark_day_excused(date, boolean) to authenticated;

-- 5. Private personal milestones (stored per-user, RLS owner-only)
create table public.user_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  milestone_key text not null check (
    milestone_key in (
      'first_prayer',
      'first_completed_day',
      'streak_3',
      'streak_7',
      'streak_14',
      'streak_30',
      'prayers_50',
      'prayers_100'
    )
  ),
  achieved_at timestamptz not null default now(),
  unique (user_id, milestone_key)
);

alter table public.user_milestones enable row level security;
revoke all on table public.user_milestones from public, anon, authenticated;

create or replace function public.list_my_milestones()
returns table (
  milestone_key text,
  achieved_at timestamptz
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
  select um.milestone_key, um.achieved_at
  from public.user_milestones um
  where um.user_id = v_uid
  order by um.achieved_at asc;
end;
$$;

revoke all on function public.list_my_milestones() from public, anon;
grant execute on function public.list_my_milestones() to authenticated;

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
      end if;
    end if;
  end loop;

  return v_newly_unlocked;
end;
$$;

revoke all on function public.record_my_milestones(text[]) from public, anon;
grant execute on function public.record_my_milestones(text[]) to authenticated;

-- 6. Update request_account_deletion to also clean up V2 push & milestone records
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

  update public.memberships
  set status = 'pending_deletion'
  where user_id = v_uid;

  select avatar_path into v_avatar_path from public.profiles where user_id = v_uid;

  delete from public.notification_jobs where user_id = v_uid;
  delete from public.push_subscriptions where user_id = v_uid;
  delete from public.notification_preferences where user_id = v_uid;
  delete from public.user_milestones where user_id = v_uid;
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

