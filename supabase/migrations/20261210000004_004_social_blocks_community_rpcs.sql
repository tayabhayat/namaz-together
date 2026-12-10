-- Migration 004: Follows, Bilateral Blocks, Granular Consent Community RPCs & Private Shared Avatars
-- Security & Privacy invariants:
-- - Zero direct client reads of other users' profiles/prayer_logs.
-- - Bilateral block checks enforced across directory, profiles, follows, avatars, and shared summaries.
-- - Granular 5-category consent enforced strictly server-side; missed/excused/Qaza/denominators/email/location NEVER returned.

create table public.follows (
  follower_id uuid not null references auth.users (id) on delete cascade,
  followed_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  constraint chk_follows_no_self check (follower_id <> followed_id)
);

create index idx_follows_followed_id on public.follows (followed_id);

alter table public.follows enable row level security;
revoke all on table public.follows from public, anon, authenticated;
grant select on table public.follows to authenticated;

create policy follows_select_own_active
  on public.follows
  for select
  to authenticated
  using (follower_id = (select auth.uid()) and (select private.is_active_member()));

create table public.blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint chk_blocks_no_self check (blocker_id <> blocked_id)
);

-- Reverse lookup index for fast bilateral block checks
create index idx_blocks_blocked_blocker on public.blocks (blocked_id, blocker_id);

alter table public.blocks enable row level security;
revoke all on table public.blocks from public, anon, authenticated;
grant select on table public.blocks to authenticated;

create policy blocks_select_own_active
  on public.blocks
  for select
  to authenticated
  using (blocker_id = (select auth.uid()) and (select private.is_active_member()));

-- Internal bilateral block check helper
create or replace function private.is_blocked_between(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.blocks b
    where (b.blocker_id = p_a and b.blocked_id = p_b)
       or (b.blocker_id = p_b and b.blocked_id = p_a)
  );
$$;

-- Internal SQL streak computation matching PRAYER_LOGIC.md exactly:
-- Consecutive fully completed eligible days; fully excused days neutral; open today does not break.
create or replace function private.compute_member_current_streak(
  p_user_id uuid,
  p_today date
)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_earliest date;
  v_cursor date;
  v_streak integer := 0;
  v_prayed integer;
  v_excused integer;
  v_eligible integer;
  v_today_completed boolean := false;
begin
  select min(pl.local_date)
  into v_earliest
  from public.prayer_logs pl
  where pl.user_id = p_user_id
    and pl.local_date <= p_today;

  if v_earliest is null then
    return 0;
  end if;

  -- Evaluate today first
  select
    count(*) filter (where pl.status = 'prayed'),
    count(*) filter (where pl.status = 'excused')
  into v_prayed, v_excused
  from public.prayer_logs pl
  where pl.user_id = p_user_id
    and pl.local_date = p_today;

  v_eligible := 5 - coalesce(v_excused, 0);
  if v_eligible > 0 and coalesce(v_prayed, 0) = v_eligible then
    v_today_completed := true;
    v_streak := 1;
  end if;

  v_cursor := p_today - 1;
  while v_cursor >= v_earliest loop
    select
      count(*) filter (where pl.status = 'prayed'),
      count(*) filter (where pl.status = 'excused')
    into v_prayed, v_excused
    from public.prayer_logs pl
    where pl.user_id = p_user_id
      and pl.local_date = v_cursor;

    v_prayed := coalesce(v_prayed, 0);
    v_excused := coalesce(v_excused, 0);
    v_eligible := 5 - v_excused;

    if v_eligible > 0 and v_prayed = v_eligible then
      v_streak := v_streak + 1;
      v_cursor := v_cursor - 1;
    elsif v_excused = 5 then
      -- Fully excused day is neutral: neither extends nor breaks
      v_cursor := v_cursor - 1;
    else
      exit;
    end if;
  end loop;

  return v_streak;
end;
$$;

-- Builds strictly consent-filtered progress JSONB for an authorized subject.
-- NEVER returns missed/excused statuses, private denominators, logging coverage, Qaza, email, or location.
create or replace function private.build_authorized_progress(
  p_target_id uuid,
  p_local_date date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_priv public.privacy_settings;
  v_daily_count integer;
  v_completed_prayers text[];
  v_weekly_total integer;
  v_monthly_total integer;
  v_streak integer;
  v_result jsonb := '{}'::jsonb;
begin
  select * into v_priv from public.privacy_settings where user_id = p_target_id;
  if not found then
    return v_result;
  end if;

  if v_priv.share_daily_count then
    select count(*)::int into v_daily_count
    from public.prayer_logs pl
    where pl.user_id = p_target_id
      and pl.local_date = p_local_date
      and pl.status = 'prayed';
    v_result := v_result || jsonb_build_object('daily_completed_count', coalesce(v_daily_count, 0));
  end if;

  if v_priv.share_prayer_indicators then
    select coalesce(array_agg(pl.prayer::text order by pl.prayer), array[]::text[])
    into v_completed_prayers
    from public.prayer_logs pl
    where pl.user_id = p_target_id
      and pl.local_date = p_local_date
      and pl.status = 'prayed';
    v_result := v_result || jsonb_build_object('completed_prayers', to_jsonb(v_completed_prayers));
  end if;

  if v_priv.share_weekly_summary then
    select count(*)::int into v_weekly_total
    from public.prayer_logs pl
    where pl.user_id = p_target_id
      and pl.local_date >= (p_local_date - 6)
      and pl.local_date <= p_local_date
      and pl.status = 'prayed';
    v_result := v_result || jsonb_build_object('weekly_completed_total', coalesce(v_weekly_total, 0));
  end if;

  if v_priv.share_monthly_summary then
    select count(*)::int into v_monthly_total
    from public.prayer_logs pl
    where pl.user_id = p_target_id
      and pl.local_date >= (p_local_date - 29)
      and pl.local_date <= p_local_date
      and pl.status = 'prayed';
    v_result := v_result || jsonb_build_object('monthly_completed_total', coalesce(v_monthly_total, 0));
  end if;

  if v_priv.share_current_streak then
    v_streak := private.compute_member_current_streak(p_target_id, p_local_date);
    v_result := v_result || jsonb_build_object('current_streak', v_streak);
  end if;

  return v_result;
end;
$$;

-- Paginated, alphabetic registered-member directory (never ranked by worship score)
create or replace function public.list_community_directory(
  p_local_date date,
  p_search text default null,
  p_cursor_username text default null,
  p_limit integer default 25
)
returns table (
  username text,
  display_name text,
  avatar_path text,
  is_following boolean,
  shared_progress jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_limit integer := least(greatest(coalesce(p_limit, 25), 1), 50);
  v_search text := nullif(trim(coalesce(p_search, '')), '');
  v_cursor text := nullif(lower(trim(coalesce(p_cursor_username, ''))), '');
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_local_date is null then
    raise exception 'invalid_date' using errcode = '22023';
  end if;

  if v_search is not null and char_length(v_search) > 64 then
    raise exception 'search_too_long' using errcode = '22023';
  end if;

  return query
  select
    p.username,
    p.display_name,
    p.avatar_path,
    exists (
      select 1 from public.follows f
      where f.follower_id = v_uid and f.followed_id = p.user_id
    ) as is_following,
    private.build_authorized_progress(p.user_id, p_local_date) as shared_progress
  from public.profiles p
  join public.memberships m on m.user_id = p.user_id and m.status = 'active'
  join public.privacy_settings ps on ps.user_id = p.user_id and ps.directory_visible = true
  where p.user_id <> v_uid
    and not private.is_blocked_between(v_uid, p.user_id)
    and (v_cursor is null or p.username > v_cursor)
    and (
      v_search is null
      or p.username ilike ('%' || replace(replace(v_search, '%', '\%'), '_', '\_') || '%') escape '\'
      or p.display_name ilike ('%' || replace(replace(v_search, '%', '\%'), '_', '\_') || '%') escape '\'
    )
  order by p.username asc
  limit v_limit;
end;
$$;

revoke all on function public.list_community_directory(date, text, text, integer) from public, anon;
grant execute on function public.list_community_directory(date, text, text, integer) to authenticated;

-- Authorized single member profile summary (respects directory visibility, follow/circle visibility, blocks, and granular consent)
create or replace function public.get_member_profile(
  p_username text,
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
  v_norm text := lower(trim(coalesce(p_username, '')));
  v_target public.profiles;
  v_priv public.privacy_settings;
  v_is_self boolean;
  v_is_following boolean;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select p.* into v_target
  from public.profiles p
  join public.memberships m on m.user_id = p.user_id and m.status = 'active'
  where p.username = v_norm;

  if not found then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  v_is_self := (v_target.user_id = v_uid);
  if not v_is_self and private.is_blocked_between(v_uid, v_target.user_id) then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  select * into v_priv from public.privacy_settings where user_id = v_target.user_id;

  -- Non-self viewers require directory_visible = true (circle-only visibility added via circle RPCs in 005)
  if not v_is_self and not coalesce(v_priv.directory_visible, false) then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  select exists (
    select 1 from public.follows f
    where f.follower_id = v_uid and f.followed_id = v_target.user_id
  ) into v_is_following;

  return jsonb_build_object(
    'username', v_target.username,
    'display_name', v_target.display_name,
    'avatar_path', v_target.avatar_path,
    'is_self', v_is_self,
    'is_following', v_is_following,
    'shared_progress', private.build_authorized_progress(v_target.user_id, p_local_date)
  );
end;
$$;

revoke all on function public.get_member_profile(text, date) from public, anon;
grant execute on function public.get_member_profile(text, date) to authenticated;

-- Follow / Unfollow / List Following
create or replace function public.follow_member(p_username text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_target_id uuid;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select p.user_id into v_target_id
  from public.profiles p
  join public.memberships m on m.user_id = p.user_id and m.status = 'active'
  join public.privacy_settings ps on ps.user_id = p.user_id and ps.directory_visible = true
  where p.username = lower(trim(coalesce(p_username, '')));

  if v_target_id is null or v_target_id = v_uid or private.is_blocked_between(v_uid, v_target_id) then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  insert into public.follows (follower_id, followed_id)
  values (v_uid, v_target_id)
  on conflict (follower_id, followed_id) do nothing;

  return true;
end;
$$;

revoke all on function public.follow_member(text) from public, anon;
grant execute on function public.follow_member(text) to authenticated;

create or replace function public.unfollow_member(p_username text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_target_id uuid;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select p.user_id into v_target_id
  from public.profiles p
  where p.username = lower(trim(coalesce(p_username, '')));

  if v_target_id is null then
    return false;
  end if;

  delete from public.follows
  where follower_id = v_uid and followed_id = v_target_id;
  return true;
end;
$$;

revoke all on function public.unfollow_member(text) from public, anon;
grant execute on function public.unfollow_member(text) to authenticated;

create or replace function public.list_my_following(p_local_date date)
returns table (
  username text,
  display_name text,
  avatar_path text,
  shared_progress jsonb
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
    p.username,
    p.display_name,
    p.avatar_path,
    private.build_authorized_progress(p.user_id, p_local_date) as shared_progress
  from public.follows f
  join public.profiles p on p.user_id = f.followed_id
  join public.memberships m on m.user_id = p.user_id and m.status = 'active'
  join public.privacy_settings ps on ps.user_id = p.user_id and ps.directory_visible = true
  where f.follower_id = v_uid
    and not private.is_blocked_between(v_uid, p.user_id)
  order by p.username asc;
end;
$$;

revoke all on function public.list_my_following(date) from public, anon;
grant execute on function public.list_my_following(date) to authenticated;

-- Block / Unblock / List Blocks (bilateral cleanup of follows)
create or replace function public.block_member(p_username text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_target_id uuid;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select p.user_id into v_target_id
  from public.profiles p
  where p.username = lower(trim(coalesce(p_username, '')));

  if v_target_id is null or v_target_id = v_uid then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  insert into public.blocks (blocker_id, blocked_id)
  values (v_uid, v_target_id)
  on conflict (blocker_id, blocked_id) do nothing;

  -- Remove follows in both directions atomically
  delete from public.follows
  where (follower_id = v_uid and followed_id = v_target_id)
     or (follower_id = v_target_id and followed_id = v_uid);

  return true;
end;
$$;

revoke all on function public.block_member(text) from public, anon;
grant execute on function public.block_member(text) to authenticated;

create or replace function public.unblock_member(p_username text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_target_id uuid;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select p.user_id into v_target_id
  from public.profiles p
  where p.username = lower(trim(coalesce(p_username, '')));

  if v_target_id is null then
    return false;
  end if;

  delete from public.blocks
  where blocker_id = v_uid and blocked_id = v_target_id;
  return true;
end;
$$;

revoke all on function public.unblock_member(text) from public, anon;
grant execute on function public.unblock_member(text) to authenticated;

create or replace function public.list_my_blocks()
returns table (
  username text,
  display_name text,
  blocked_at timestamptz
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
  select p.username, p.display_name, b.created_at as blocked_at
  from public.blocks b
  join public.profiles p on p.user_id = b.blocked_id
  where b.blocker_id = v_uid
  order by b.created_at desc;
end;
$$;

revoke all on function public.list_my_blocks() from public, anon;
grant execute on function public.list_my_blocks() to authenticated;

-- Allow active members to read (create short-lived signed URLs for) authorized directory-visible non-blocked member avatars
create policy avatars_select_directory_authorized
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'avatars'
    and (select private.is_active_member())
    and exists (
      select 1
      from public.profiles p
      join public.memberships m on m.user_id = p.user_id and m.status = 'active'
      join public.privacy_settings ps on ps.user_id = p.user_id and ps.directory_visible = true
      where p.user_id::text = (storage.foldername(name))[1]
        and not private.is_blocked_between((select auth.uid()), p.user_id)
    )
  );

