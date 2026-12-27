-- Migration 014: V2 Direct In-App Circle Member Invitations, Circle Join & Challenge Notifications,
-- Accurate Follower Notification Copy & Deletion Cleanup.
-- Forward-only, additive, deny-by-default RLS.

-- 1. Direct in-app circle invitations to discoverable or connected registered members
create table if not exists public.circle_member_invites (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  inviter_id uuid not null references auth.users (id) on delete cascade,
  invitee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'revoked')),
  expires_at timestamptz not null default (now() + interval '14 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_circle_member_invite_not_self check (inviter_id <> invitee_id)
);

create unique index if not exists idx_circle_member_invites_pending_unique
  on public.circle_member_invites (circle_id, invitee_id)
  where status = 'pending';

create index if not exists idx_circle_member_invites_invitee_pending
  on public.circle_member_invites (invitee_id, created_at desc)
  where status = 'pending';

drop trigger if exists trg_circle_member_invites_updated_at on public.circle_member_invites;
create trigger trg_circle_member_invites_updated_at
  before update on public.circle_member_invites
  for each row execute function private.set_updated_at();

alter table public.circle_member_invites enable row level security;
revoke all on table public.circle_member_invites from public, anon, authenticated;

-- 2. Circle owner sends an in-app invitation to a discoverable (or connected) non-blocked member
create or replace function public.send_circle_member_invite(
  p_circle_id uuid,
  p_target_username text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_norm text := lower(trim(coalesce(p_target_username, '')));
  v_circle public.circles;
  v_target public.profiles;
  v_inviter_name text;
  v_can_discover boolean;
  v_invite_id uuid;
  v_recent_count integer;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_circle
  from public.circles
  where id = p_circle_id and owner_id = v_uid;

  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select count(*)::int into v_recent_count
  from public.rate_limit_events
  where user_id = v_uid
    and action = 'circle_member_invite'
    and created_at > now() - interval '1 hour';

  if v_recent_count >= 25 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  select p.* into v_target
  from public.profiles p
  join public.memberships m on m.user_id = p.user_id and m.status = 'active'
  where p.username = v_norm;

  if not found or v_target.user_id = v_uid then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  if private.is_blocked_between(v_uid, v_target.user_id) then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  -- Require directory visibility or existing follow relationship so private accounts cannot be enumerated
  select (
    coalesce(ps.directory_visible, false)
    or exists (
      select 1 from public.follows f
      where (f.follower_id = v_uid and f.followed_id = v_target.user_id)
         or (f.follower_id = v_target.user_id and f.followed_id = v_uid)
    )
  ) into v_can_discover
  from public.privacy_settings ps
  where ps.user_id = v_target.user_id;

  if not coalesce(v_can_discover, false) then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.circle_members
    where circle_id = p_circle_id and user_id = v_target.user_id
  ) then
    raise exception 'already_in_circle' using errcode = 'P0001';
  end if;

  insert into public.rate_limit_events (user_id, action)
  values (v_uid, 'circle_member_invite');

  insert into public.circle_member_invites (circle_id, inviter_id, invitee_id, status, expires_at)
  values (p_circle_id, v_uid, v_target.user_id, 'pending', now() + interval '14 days')
  on conflict (circle_id, invitee_id) where (status = 'pending')
  do update set expires_at = now() + interval '14 days', updated_at = now()
  returning id into v_invite_id;

  select coalesce(nullif(trim(display_name), ''), username)
  into v_inviter_name
  from public.profiles
  where user_id = v_uid;

  insert into public.notifications (user_id, kind, title, body, link_path)
  values (
    v_target.user_id,
    'circle_invite',
    'Prayer circle invitation',
    left(coalesce(v_inviter_name, 'A friend'), 40) || ' invited you to join "' || left(v_circle.name, 60) || '".',
    '/circles'
  );

  return v_invite_id;
end;
$$;

revoke all on function public.send_circle_member_invite(uuid, text) from public, anon;
grant execute on function public.send_circle_member_invite(uuid, text) to authenticated;

-- 3. List pending in-app circle invitations for the signed-in user
create or replace function public.list_my_pending_circle_invites()
returns table (
  id uuid,
  circle_id uuid,
  circle_name text,
  circle_description text,
  inviter_username text,
  inviter_display_name text,
  expires_at timestamptz,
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
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select
    cmi.id,
    c.id as circle_id,
    c.name as circle_name,
    c.description as circle_description,
    p.username as inviter_username,
    p.display_name as inviter_display_name,
    cmi.expires_at,
    cmi.created_at
  from public.circle_member_invites cmi
  join public.circles c on c.id = cmi.circle_id
  join public.profiles p on p.user_id = cmi.inviter_id
  where cmi.invitee_id = v_uid
    and cmi.status = 'pending'
    and cmi.expires_at > now()
    and not private.is_blocked_between(v_uid, cmi.inviter_id)
  order by cmi.created_at desc;
end;
$$;

revoke all on function public.list_my_pending_circle_invites() from public, anon;
grant execute on function public.list_my_pending_circle_invites() to authenticated;

-- 4. Respond to an in-app circle invitation (all circle sharing flags default to FALSE)
create or replace function public.respond_circle_member_invite(
  p_invite_id uuid,
  p_accept boolean,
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
  v_inv public.circle_member_invites;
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

  select * into v_inv
  from public.circle_member_invites
  where id = p_invite_id
    and invitee_id = v_uid
    and status = 'pending'
  for update;

  if not found or v_inv.expires_at <= now() then
    raise exception 'invalid_or_expired_invite' using errcode = 'P0001';
  end if;

  select * into v_circle from public.circles where id = v_inv.circle_id;
  if not found then
    raise exception 'circle_not_found' using errcode = 'P0002';
  end if;

  if not coalesce(p_accept, false) then
    update public.circle_member_invites
    set status = 'declined'
    where id = v_inv.id;

    return jsonb_build_object('accepted', false, 'circle_id', v_circle.id);
  end if;

  if private.is_blocked_between(v_uid, v_circle.owner_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.circle_member_invites
  set status = 'accepted'
  where id = v_inv.id;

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
    v_circle.id,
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

  return jsonb_build_object(
    'accepted', true,
    'circle_id', v_circle.id,
    'circle_name', v_circle.name
  );
end;
$$;

revoke all on function public.respond_circle_member_invite(uuid, boolean, boolean, boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.respond_circle_member_invite(uuid, boolean, boolean, boolean, boolean, boolean, boolean) to authenticated;

-- 5. Notify circle members when a new circle-scoped challenge is created
create or replace function private.notify_circle_on_challenge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_circle_name text;
  v_creator_name text;
begin
  if new.circle_id is null then
    return new;
  end if;

  select name into v_circle_name from public.circles where id = new.circle_id;
  select coalesce(nullif(trim(display_name), ''), username)
  into v_creator_name
  from public.profiles
  where user_id = new.created_by;

  if v_circle_name is null then
    return new;
  end if;

  insert into public.notifications (user_id, kind, title, body, link_path)
  select
    cm.user_id,
    'challenge',
    'New circle challenge',
    left(coalesce(v_creator_name, 'A member'), 40) || ' started "' || left(new.title, 60) || '" in ' || left(v_circle_name, 50) || '.',
    '/challenges'
  from public.circle_members cm
  join public.memberships m on m.user_id = cm.user_id and m.status = 'active'
  where cm.circle_id = new.circle_id
    and cm.user_id <> new.created_by
    and not private.is_blocked_between(new.created_by, cm.user_id);

  return new;
exception
  when others then
    return new;
end;
$$;

revoke all on function private.notify_circle_on_challenge() from public, anon, authenticated;

drop trigger if exists trg_challenges_notify_circle on public.challenges;
create trigger trg_challenges_notify_circle
  after insert on public.challenges
  for each row execute function private.notify_circle_on_challenge();

-- 6. Refine follower notification copy ('New follower' instead of 'New friend request')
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
    'New follower',
    left(v_name, 40) || ' started following your shared updates.',
    '/community'
  );

  return new;
exception
  when others then
    return new;
end;
$$;

revoke all on function private.notify_on_new_follower() from public, anon, authenticated;

-- 7. Include circle_member_invites in request_account_deletion cleanup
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
  delete from public.circle_member_invites where inviter_id = v_uid or invitee_id = v_uid;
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

