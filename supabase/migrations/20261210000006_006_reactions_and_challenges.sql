-- Migration 006: Supportive Reactions & Consistency Challenges
-- Positive, respectful encouragement only; no rankings, no leaderboards, no spam.

create type public.reaction_kind as enum ('dua', 'mashallah', 'keep_going', 'encouragement');

create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null,
  kind public.reaction_kind not null,
  created_at timestamptz not null default now(),
  constraint uq_reactions_once unique (sender_id, recipient_id, local_date, kind),
  constraint chk_reactions_no_self check (sender_id <> recipient_id)
);

create index idx_reactions_sender_rate on public.reactions (sender_id, created_at desc);
create index idx_reactions_recipient_date on public.reactions (recipient_id, local_date desc);

alter table public.reactions enable row level security;
revoke all on table public.reactions from public, anon, authenticated;

-- Supportive reaction RPC: verifies active membership, no self, bilateral block, recipient visibility & sharing consent, rate limit (30/hr)
create or replace function public.send_reaction(
  p_recipient_username text,
  p_local_date date,
  p_kind public.reaction_kind
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_target_id uuid;
  v_priv public.privacy_settings;
  v_recent integer;
  v_can_view boolean;
  v_shares_any boolean;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_local_date is null or p_kind is null then
    raise exception 'invalid_reaction' using errcode = '22023';
  end if;

  select p.user_id into v_target_id
  from public.profiles p
  join public.memberships m on m.user_id = p.user_id and m.status = 'active'
  where p.username = lower(trim(coalesce(p_recipient_username, '')));

  if v_target_id is null or v_target_id = v_uid or private.is_blocked_between(v_uid, v_target_id) then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  select * into v_priv from public.privacy_settings where user_id = v_target_id;
  v_can_view := coalesce(v_priv.directory_visible, false) or private.shares_circle_with(v_uid, v_target_id);
  v_shares_any := coalesce(v_priv.share_daily_count, false)
    or coalesce(v_priv.share_prayer_indicators, false)
    or coalesce(v_priv.share_weekly_summary, false)
    or coalesce(v_priv.share_monthly_summary, false)
    or coalesce(v_priv.share_current_streak, false);

  if not v_can_view or not v_shares_any then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select count(*) into v_recent
  from public.reactions
  where sender_id = v_uid and created_at > now() - interval '1 hour';

  if v_recent >= 30 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  insert into public.reactions (sender_id, recipient_id, local_date, kind)
  values (v_uid, v_target_id, p_local_date, p_kind)
  on conflict (sender_id, recipient_id, local_date, kind) do nothing;

  return true;
end;
$$;

revoke all on function public.send_reaction(text, date, public.reaction_kind) from public, anon;
grant execute on function public.send_reaction(text, date, public.reaction_kind) to authenticated;

-- List reactions sent by caller to a member on a date, or received by caller on a date
create or replace function public.list_my_sent_reactions(
  p_recipient_username text,
  p_local_date date
)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_target_id uuid;
  v_kinds text[];
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select p.user_id into v_target_id
  from public.profiles p
  where p.username = lower(trim(coalesce(p_recipient_username, '')));

  if v_target_id is null or private.is_blocked_between(v_uid, v_target_id) then
    return array[]::text[];
  end if;

  select coalesce(array_agg(r.kind::text), array[]::text[])
  into v_kinds
  from public.reactions r
  where r.sender_id = v_uid
    and r.recipient_id = v_target_id
    and r.local_date = p_local_date;

  return v_kinds;
end;
$$;

revoke all on function public.list_my_sent_reactions(text, date) from public, anon;
grant execute on function public.list_my_sent_reactions(text, date) to authenticated;

create or replace function public.list_my_received_reactions(p_limit integer default 20)
returns table (
  id uuid,
  sender_username text,
  sender_display_name text,
  local_date date,
  kind public.reaction_kind,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select
    r.id,
    p.username as sender_username,
    p.display_name as sender_display_name,
    r.local_date,
    r.kind,
    r.created_at
  from public.reactions r
  join public.profiles p on p.user_id = r.sender_id
  join public.memberships m on m.user_id = r.sender_id and m.status = 'active'
  where r.recipient_id = v_uid
    and not private.is_blocked_between(v_uid, r.sender_id)
  order by r.created_at desc
  limit v_limit;
end;
$$;

revoke all on function public.list_my_received_reactions(integer) from public, anon;
grant execute on function public.list_my_received_reactions(integer) to authenticated;

-- =============================================================================
-- CONSISTENCY CHALLENGES (Optional personal participation; NO public rankings)
-- =============================================================================
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 100),
  description text not null default '' check (char_length(description) <= 400),
  circle_id uuid references public.circles (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint chk_challenges_date_order check (end_date >= start_date and (end_date - start_date) <= 365)
);

alter table public.challenges enable row level security;
revoke all on table public.challenges from public, anon, authenticated;

create table public.challenge_members (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

create index idx_challenge_members_user on public.challenge_members (user_id);

alter table public.challenge_members enable row level security;
revoke all on table public.challenge_members from public, anon, authenticated;

create or replace function public.create_challenge(
  p_title text,
  p_description text,
  p_start_date date,
  p_end_date date,
  p_circle_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_title text := trim(coalesce(p_title, ''));
  v_desc text := trim(coalesce(p_description, ''));
  v_id uuid;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if char_length(v_title) < 3 or char_length(v_title) > 100 then
    raise exception 'invalid_challenge_title' using errcode = '22023';
  end if;

  if p_start_date is null or p_end_date is null or p_end_date < p_start_date or (p_end_date - p_start_date) > 365 then
    raise exception 'invalid_date_range' using errcode = '22023';
  end if;

  if p_circle_id is not null then
    if not exists (
      select 1 from public.circle_members where circle_id = p_circle_id and user_id = v_uid
    ) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  end if;

  insert into public.challenges (title, description, circle_id, start_date, end_date, created_by)
  values (v_title, v_desc, p_circle_id, p_start_date, p_end_date, v_uid)
  returning id into v_id;

  insert into public.challenge_members (challenge_id, user_id)
  values (v_id, v_uid)
  on conflict do nothing;

  return v_id;
end;
$$;

revoke all on function public.create_challenge(text, text, date, date, uuid) from public, anon;
grant execute on function public.create_challenge(text, text, date, date, uuid) to authenticated;

create or replace function public.join_challenge(p_challenge_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_circle_id uuid;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select circle_id into v_circle_id from public.challenges where id = p_challenge_id;
  if not found then
    raise exception 'challenge_not_found' using errcode = 'P0002';
  end if;

  if v_circle_id is not null and not exists (
    select 1 from public.circle_members where circle_id = v_circle_id and user_id = v_uid
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.challenge_members (challenge_id, user_id)
  values (p_challenge_id, v_uid)
  on conflict do nothing;

  return true;
end;
$$;

revoke all on function public.join_challenge(uuid) from public, anon;
grant execute on function public.join_challenge(uuid) to authenticated;

create or replace function public.leave_challenge(p_challenge_id uuid)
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

  delete from public.challenge_members
  where challenge_id = p_challenge_id and user_id = v_uid;
  return found;
end;
$$;

revoke all on function public.leave_challenge(uuid) from public, anon;
grant execute on function public.leave_challenge(uuid) to authenticated;

create or replace function public.list_challenges()
returns table (
  id uuid,
  title text,
  description text,
  circle_id uuid,
  circle_name text,
  start_date date,
  end_date date,
  participant_count integer,
  is_joined boolean,
  my_prayed_count integer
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
    ch.id,
    ch.title,
    ch.description,
    ch.circle_id,
    c.name as circle_name,
    ch.start_date,
    ch.end_date,
    (select count(*)::int from public.challenge_members cm where cm.challenge_id = ch.id) as participant_count,
    exists (
      select 1 from public.challenge_members cm where cm.challenge_id = ch.id and cm.user_id = v_uid
    ) as is_joined,
    (
      select count(*)::int
      from public.prayer_logs pl
      where pl.user_id = v_uid
        and pl.local_date >= ch.start_date
        and pl.local_date <= ch.end_date
        and pl.status = 'prayed'
    ) as my_prayed_count
  from public.challenges ch
  left join public.circles c on c.id = ch.circle_id
  where ch.circle_id is null
     or exists (select 1 from public.circle_members cm where cm.circle_id = ch.circle_id and cm.user_id = v_uid)
  order by ch.start_date desc, ch.title asc
  limit 50;
end;
$$;

revoke all on function public.list_challenges() from public, anon;
grant execute on function public.list_challenges() to authenticated;

