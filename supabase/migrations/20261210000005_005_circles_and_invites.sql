-- Migration 005: Private Prayer Circles, Expiring Single-Use Invites, Ownership Transfer & Consent Views
-- Invariants:
-- - Circle membership NEVER overrides personal sharing flags.
-- - Circle owners do NOT gain access to members' private prayer records.
-- - Non-members cannot view circle metadata, members, or invites.
-- - No leaderboards or competitive worship rankings (alphabetic member ordering only).

create type public.circle_role as enum ('owner', 'member');

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 80),
  description text not null default '' check (char_length(description) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_circles_owner_id on public.circles (owner_id);

create trigger trg_circles_updated_at
  before update on public.circles
  for each row execute function private.set_updated_at();

alter table public.circles enable row level security;
revoke all on table public.circles from public, anon, authenticated;

create table public.circle_members (
  circle_id uuid not null references public.circles (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.circle_role not null default 'member',
  share_progress boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);

create index idx_circle_members_user_id on public.circle_members (user_id);

alter table public.circle_members enable row level security;
revoke all on table public.circle_members from public, anon, authenticated;

create table public.circle_invites (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  token_hash text not null unique check (char_length(token_hash) = 64),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint chk_circle_invite_expiry
    check (expires_at > created_at and expires_at <= created_at + interval '30 days')
);

create index idx_circle_invites_circle on public.circle_invites (circle_id, created_at desc);

alter table public.circle_invites enable row level security;
revoke all on table public.circle_invites from public, anon, authenticated;

-- Internal helper: check shared active circle membership
create or replace function private.shares_circle_with(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.circle_members cm1
    join public.circle_members cm2 on cm1.circle_id = cm2.circle_id
    where cm1.user_id = p_a
      and cm2.user_id = p_b
  );
$$;

-- Upgrade get_member_profile to also allow circle co-members (still respecting bilateral blocks & personal sharing consent)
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
  v_can_view boolean;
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

  v_can_view := v_is_self
    or coalesce(v_priv.directory_visible, false)
    or private.shares_circle_with(v_uid, v_target.user_id);

  if not v_can_view then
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

-- Create private circle
create or replace function public.create_circle(
  p_name text,
  p_description text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text := trim(coalesce(p_name, ''));
  v_desc text := trim(coalesce(p_description, ''));
  v_circle_id uuid;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'invalid_circle_name' using errcode = '22023';
  end if;

  if char_length(v_desc) > 300 then
    raise exception 'invalid_circle_description' using errcode = '22023';
  end if;

  insert into public.circles (owner_id, name, description)
  values (v_uid, v_name, v_desc)
  returning id into v_circle_id;

  insert into public.circle_members (circle_id, user_id, role, share_progress)
  values (v_circle_id, v_uid, 'owner', false);

  return jsonb_build_object('id', v_circle_id, 'name', v_name, 'description', v_desc);
end;
$$;

revoke all on function public.create_circle(text, text) from public, anon;
grant execute on function public.create_circle(text, text) to authenticated;

-- Update circle settings (owner only)
create or replace function public.update_circle(
  p_circle_id uuid,
  p_name text,
  p_description text default ''
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text := trim(coalesce(p_name, ''));
  v_desc text := trim(coalesce(p_description, ''));
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'invalid_circle_name' using errcode = '22023';
  end if;

  if char_length(v_desc) > 300 then
    raise exception 'invalid_circle_description' using errcode = '22023';
  end if;

  update public.circles
  set name = v_name,
      description = v_desc
  where id = p_circle_id
    and owner_id = v_uid;

  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return true;
end;
$$;

revoke all on function public.update_circle(uuid, text, text) from public, anon;
grant execute on function public.update_circle(uuid, text, text) to authenticated;

-- Delete circle (owner only)
create or replace function public.delete_circle(p_circle_id uuid)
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

  delete from public.circles
  where id = p_circle_id
    and owner_id = v_uid;

  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return true;
end;
$$;

revoke all on function public.delete_circle(uuid) from public, anon;
grant execute on function public.delete_circle(uuid) to authenticated;

-- List caller's own circles
create or replace function public.list_my_circles()
returns table (
  id uuid,
  name text,
  description text,
  my_role public.circle_role,
  my_share_progress boolean,
  member_count integer,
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
    c.id,
    c.name,
    c.description,
    cm.role as my_role,
    cm.share_progress as my_share_progress,
    (
      select count(*)::int
      from public.circle_members cm2
      join public.memberships m2 on m2.user_id = cm2.user_id and m2.status = 'active'
      where cm2.circle_id = c.id
        and (cm2.user_id = v_uid or not private.is_blocked_between(v_uid, cm2.user_id))
    ) as member_count,
    c.created_at
  from public.circle_members cm
  join public.circles c on c.id = cm.circle_id
  where cm.user_id = v_uid
  order by c.name asc;
end;
$$;

revoke all on function public.list_my_circles() from public, anon;
grant execute on function public.list_my_circles() to authenticated;

-- Toggle own per-circle sharing consent
create or replace function public.set_my_circle_sharing(
  p_circle_id uuid,
  p_share_progress boolean
)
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

  update public.circle_members
  set share_progress = coalesce(p_share_progress, false)
  where circle_id = p_circle_id
    and user_id = v_uid;

  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return coalesce(p_share_progress, false);
end;
$$;

revoke all on function public.set_my_circle_sharing(uuid, boolean) from public, anon;
grant execute on function public.set_my_circle_sharing(uuid, boolean) to authenticated;

-- Owner-only: issue single-use expiring 256-bit circle invite (rate-limited 20/day)
create or replace function public.issue_circle_invite(
  p_circle_id uuid,
  p_expires_in_hours integer default 168
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_recent integer;
  v_raw_token text;
  v_hash text;
  v_expires_at timestamptz;
  v_invite_id uuid;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.circles c where c.id = p_circle_id and c.owner_id = v_uid
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_expires_in_hours is null or p_expires_in_hours < 1 or p_expires_in_hours > 720 then
    raise exception 'invalid_expiry_range' using errcode = '22023';
  end if;

  select count(*) into v_recent
  from public.circle_invites
  where created_by = v_uid and created_at > now() - interval '24 hours';

  if v_recent >= 20 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  v_raw_token := rtrim(
    replace(replace(encode(extensions.gen_random_bytes(32), 'base64'), '+', '-'), '/', '_'),
    '='
  );
  v_hash := encode(extensions.digest(convert_to(v_raw_token, 'utf8'), 'sha256'), 'hex');
  v_expires_at := now() + make_interval(hours => p_expires_in_hours);

  insert into public.circle_invites (circle_id, token_hash, expires_at, created_by)
  values (p_circle_id, v_hash, v_expires_at, v_uid)
  returning id into v_invite_id;

  return jsonb_build_object('invite_id', v_invite_id, 'token', v_raw_token, 'expires_at', v_expires_at);
end;
$$;

revoke all on function public.issue_circle_invite(uuid, integer) from public, anon;
grant execute on function public.issue_circle_invite(uuid, integer) to authenticated;

create or replace function public.revoke_circle_invite(p_invite_id uuid)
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

  update public.circle_invites ci
  set revoked_at = now()
  from public.circles c
  where ci.id = p_invite_id
    and ci.circle_id = c.id
    and c.owner_id = v_uid
    and ci.used_at is null
    and ci.revoked_at is null;

  return found;
end;
$$;

revoke all on function public.revoke_circle_invite(uuid) from public, anon;
grant execute on function public.revoke_circle_invite(uuid) to authenticated;

create or replace function public.list_circle_invites(p_circle_id uuid)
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
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.circles c where c.id = p_circle_id and c.owner_id = v_uid
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select ci.id, ci.expires_at, ci.used_at, ci.revoked_at, ci.created_at
  from public.circle_invites ci
  where ci.circle_id = p_circle_id
  order by ci.created_at desc
  limit 25;
end;
$$;

revoke all on function public.list_circle_invites(uuid) from public, anon;
grant execute on function public.list_circle_invites(uuid) to authenticated;

-- Atomic single-use circle invite redemption (rate-limited, blocks respected)
create or replace function public.accept_circle_invite(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_failed integer;
  v_clean text := trim(coalesce(p_token, ''));
  v_hash text;
  v_circle_id uuid;
  v_owner_id uuid;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select count(*) into v_failed
  from public.rate_limit_events
  where user_id = v_uid
    and action = 'circle_invite_failed'
    and created_at > now() - interval '1 hour';

  if v_failed >= 10 then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  if char_length(v_clean) < 16 or char_length(v_clean) > 128 then
    insert into public.rate_limit_events (user_id, action) values (v_uid, 'circle_invite_failed');
    return jsonb_build_object('ok', false, 'error', 'invite_invalid');
  end if;

  v_hash := encode(extensions.digest(convert_to(v_clean, 'utf8'), 'sha256'), 'hex');

  -- Peek owner to refuse joining a circle owned by a bilaterally blocked user without consuming token
  select c.owner_id into v_owner_id
  from public.circle_invites ci
  join public.circles c on c.id = ci.circle_id
  where ci.token_hash = v_hash
    and ci.used_at is null
    and ci.revoked_at is null
    and ci.expires_at > now();

  if v_owner_id is not null and private.is_blocked_between(v_uid, v_owner_id) then
    return jsonb_build_object('ok', false, 'error', 'invite_invalid');
  end if;

  -- Single atomic UPDATE guarantees only 1 concurrent redeemer claims the invite
  update public.circle_invites
  set used_at = now(),
      used_by = v_uid
  where token_hash = v_hash
    and used_at is null
    and revoked_at is null
    and expires_at > now()
  returning circle_id into v_circle_id;

  if v_circle_id is null then
    insert into public.rate_limit_events (user_id, action) values (v_uid, 'circle_invite_failed');
    return jsonb_build_object('ok', false, 'error', 'invite_invalid');
  end if;

  insert into public.circle_members (circle_id, user_id, role, share_progress)
  values (v_circle_id, v_uid, 'member', false)
  on conflict (circle_id, user_id) do nothing;

  return jsonb_build_object('ok', true, 'circle_id', v_circle_id);
end;
$$;

revoke all on function public.accept_circle_invite(text) from public, anon;
grant execute on function public.accept_circle_invite(text) to authenticated;

-- List circle members and strictly consent-filtered progress (alphabetic order; never rankings)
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
        'circle_sharing_enabled', cm.share_progress,
        'shared_progress',
          case
            when cm.share_progress then private.build_authorized_progress(cm.user_id, p_local_date)
            else '{}'::jsonb
          end
      )
      order by p.username asc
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
    'my_share_progress', v_my_member.share_progress,
    'members', v_members
  );
end;
$$;

revoke all on function public.list_circle_progress(uuid, date) from public, anon;
grant execute on function public.list_circle_progress(uuid, date) to authenticated;

-- Transfer ownership atomically (owner only)
create or replace function public.transfer_circle_ownership(
  p_circle_id uuid,
  p_new_owner_username text
)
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

  if not exists (
    select 1 from public.circles where id = p_circle_id and owner_id = v_uid
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select cm.user_id into v_target_id
  from public.circle_members cm
  join public.profiles p on p.user_id = cm.user_id
  join public.memberships m on m.user_id = cm.user_id and m.status = 'active'
  where cm.circle_id = p_circle_id
    and p.username = lower(trim(coalesce(p_new_owner_username, '')))
    and cm.user_id <> v_uid;

  if v_target_id is null then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  update public.circles set owner_id = v_target_id where id = p_circle_id;
  update public.circle_members set role = 'member' where circle_id = p_circle_id and user_id = v_uid;
  update public.circle_members set role = 'owner' where circle_id = p_circle_id and user_id = v_target_id;

  return true;
end;
$$;

revoke all on function public.transfer_circle_ownership(uuid, text) from public, anon;
grant execute on function public.transfer_circle_ownership(uuid, text) to authenticated;

-- Leave circle (self) or remove member (owner only)
create or replace function public.leave_or_remove_circle_member(
  p_circle_id uuid,
  p_target_username text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_owner_id uuid;
  v_target_id uuid;
  v_other_count integer;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select owner_id into v_owner_id from public.circles where id = p_circle_id;
  if v_owner_id is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_target_username is null or trim(p_target_username) = '' then
    -- Self leave
    if v_owner_id = v_uid then
      select count(*)::int into v_other_count
      from public.circle_members
      where circle_id = p_circle_id and user_id <> v_uid;

      if v_other_count > 0 then
        raise exception 'owner_must_transfer_before_leaving' using errcode = 'P0001';
      end if;

      delete from public.circles where id = p_circle_id;
      return true;
    end if;

    delete from public.circle_members where circle_id = p_circle_id and user_id = v_uid;
    return found;
  else
    -- Owner removing a member
    if v_owner_id <> v_uid then
      raise exception 'forbidden' using errcode = '42501';
    end if;

    select p.user_id into v_target_id
    from public.profiles p
    where p.username = lower(trim(p_target_username));

    if v_target_id is null or v_target_id = v_uid then
      raise exception 'member_not_found' using errcode = 'P0002';
    end if;

    delete from public.circle_members where circle_id = p_circle_id and user_id = v_target_id;
    return found;
  end if;
end;
$$;

revoke all on function public.leave_or_remove_circle_member(uuid, text) from public, anon;
grant execute on function public.leave_or_remove_circle_member(uuid, text) to authenticated;

-- Allow active circle co-members (not blocked) to read each other's private avatar signed URLs
create policy avatars_select_circle_authorized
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
      where p.user_id::text = (storage.foldername(name))[1]
        and private.shares_circle_with((select auth.uid()), p.user_id)
        and not private.is_blocked_between((select auth.uid()), p.user_id)
    )
  );

