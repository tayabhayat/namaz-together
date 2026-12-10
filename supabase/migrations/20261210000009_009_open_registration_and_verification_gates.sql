-- Migration 009: Default Open Registration, Combined Single-Step Onboarding,
-- Auto-Generated Unique Usernames, and Verified-Email Gates for Community & Sensitive Actions
-- Strictly forward-only: preserves all existing accounts, data, RLS, and admin-controlled invite-only toggle.

-- 1. Switch default registration_mode to 'open' while keeping 'invite_only' as an admin toggle
alter table public.app_settings
  alter column registration_mode set default 'open';

update public.app_settings
set registration_mode = 'open',
    updated_at = now()
where key = 'global';

-- 2. Record Terms & Privacy acceptance timestamp on profiles
alter table public.profiles
  add column if not exists terms_accepted_at timestamptz;

-- 3. Helper: active member with confirmed email ownership
create or replace function private.is_verified_active_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    join auth.users u on u.id = m.user_id
    where m.user_id = (select auth.uid())
      and m.status = 'active'
      and u.email_confirmed_at is not null
  );
$$;

-- 4. Helper: securely auto-generate a unique, valid, non-reserved username from full name
create or replace function private.generate_unique_username(p_full_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slug text;
  v_candidate text;
  v_suffix text;
  v_attempt integer := 0;
begin
  v_slug := lower(coalesce(p_full_name, ''));
  v_slug := regexp_replace(v_slug, '[^a-z0-9]+', '_', 'g');
  v_slug := trim(both '_' from v_slug);
  v_slug := left(v_slug, 18);
  v_slug := trim(trailing '_' from v_slug);

  if char_length(v_slug) < 3 or not private.is_valid_username(v_slug) then
    v_slug := 'member';
  end if;

  -- Try clean base first if not 'member' and currently available
  if v_slug <> 'member' and private.is_valid_username(v_slug) then
    if not exists (select 1 from public.profiles p where p.username = v_slug) then
      return v_slug;
    end if;
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_suffix := lower(encode(extensions.gen_random_bytes(3), 'hex')); -- 6 hex chars
    v_candidate := left(v_slug, 23) || '_' || v_suffix;
    if private.is_valid_username(v_candidate)
       and not exists (select 1 from public.profiles p where p.username = v_candidate) then
      return v_candidate;
    end if;
    if v_attempt >= 25 then
      return 'm_' || lower(encode(extensions.gen_random_bytes(6), 'hex'));
    end if;
  end loop;
end;
$$;

-- 5. Single-step combined registration activation + onboarding RPC
-- Supports direct parameters OR fallback to auth.users.raw_user_meta_data captured at signup.
-- Enforces open registration OR existing invited membership; preserves suspension & deletion blocks.
create or replace function public.register_and_activate_account(
  p_display_name text default null,
  p_timezone text default null,
  p_city text default null,
  p_city_lat double precision default null,
  p_city_lng double precision default null,
  p_calculation_method public.calculation_method default null,
  p_madhab public.madhab default null,
  p_terms_accepted boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_meta jsonb;
  v_status public.membership_status;
  v_mode public.registration_mode;
  v_existing_username text;
  v_display_name text;
  v_timezone text;
  v_city text;
  v_city_lat double precision;
  v_city_lng double precision;
  v_method public.calculation_method;
  v_madhab public.madhab;
  v_terms_ok boolean;
  v_username text;
  v_recent_activations integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select raw_user_meta_data into v_meta
  from auth.users
  where id = v_uid;

  select status into v_status
  from public.memberships
  where user_id = v_uid
  for update;

  if v_status = 'suspended' or v_status = 'pending_deletion' then
    raise exception 'account_not_allowed' using errcode = '42501';
  end if;

  if v_status = 'active' then
    select p.username into v_existing_username from public.profiles p where p.user_id = v_uid;
    return jsonb_build_object(
      'status', 'active',
      'username', v_existing_username,
      'already_active', true
    );
  end if;

  -- If no membership yet, verify registration_mode = 'open'
  if v_status is null then
    select registration_mode into v_mode from public.app_settings where key = 'global';
    if v_mode <> 'open' then
      raise exception 'invite_required' using errcode = '42501';
    end if;

    -- Light per-account activation rate limit guard
    select count(*) into v_recent_activations
    from public.rate_limit_events
    where user_id = v_uid
      and action = 'open_signup_activated'
      and created_at > now() - interval '1 hour';

    if v_recent_activations >= 5 then
      raise exception 'rate_limited' using errcode = 'P0001';
    end if;
  end if;

  v_display_name := trim(coalesce(
    nullif(trim(coalesce(p_display_name, '')), ''),
    nullif(trim(coalesce(v_meta->>'full_name', '')), ''),
    nullif(trim(coalesce(v_meta->>'name', '')), ''),
    ''
  ));

  if char_length(v_display_name) < 1 or char_length(v_display_name) > 80 then
    raise exception 'invalid_display_name' using errcode = '22023';
  end if;

  v_terms_ok := coalesce(
    p_terms_accepted,
    case when lower(coalesce(v_meta->>'accepted_terms', '')) = 'true' then true else false end
  );

  if not v_terms_ok and v_status is null then
    raise exception 'terms_acceptance_required' using errcode = '22023';
  end if;

  v_city := trim(coalesce(
    nullif(trim(coalesce(p_city, '')), ''),
    nullif(trim(coalesce(v_meta->>'city', '')), ''),
    'Lahore, Pakistan'
  ));
  if char_length(v_city) > 120 then
    raise exception 'invalid_city' using errcode = '22023';
  end if;

  v_timezone := trim(coalesce(
    nullif(trim(coalesce(p_timezone, '')), ''),
    nullif(trim(coalesce(v_meta->>'timezone', '')), ''),
    'Asia/Karachi'
  ));
  if not exists (select 1 from pg_timezone_names where name = v_timezone) then
    raise exception 'invalid_timezone' using errcode = '22023';
  end if;

  v_city_lat := coalesce(
    p_city_lat,
    case when (v_meta->>'city_lat') ~ '^-?[0-9]+(\.[0-9]+)?$' then (v_meta->>'city_lat')::double precision else null end,
    31.5204
  );
  v_city_lng := coalesce(
    p_city_lng,
    case when (v_meta->>'city_lng') ~ '^-?[0-9]+(\.[0-9]+)?$' then (v_meta->>'city_lng')::double precision else null end,
    74.3587
  );
  if v_city_lat < -90 or v_city_lat > 90 or v_city_lng < -180 or v_city_lng > 180 then
    raise exception 'invalid_coordinates' using errcode = '22023';
  end if;

  begin
    v_method := coalesce(
      p_calculation_method,
      nullif(v_meta->>'calculation_method', '')::public.calculation_method,
      'Karachi'::public.calculation_method
    );
  exception when invalid_text_representation then
    v_method := 'Karachi'::public.calculation_method;
  end;

  begin
    v_madhab := coalesce(
      p_madhab,
      nullif(v_meta->>'madhab', '')::public.madhab,
      'Hanafi'::public.madhab
    );
  exception when invalid_text_representation then
    v_madhab := 'Hanafi'::public.madhab;
  end;

  -- Create or activate membership safely
  if v_status is null then
    insert into public.memberships (user_id, status)
    values (v_uid, 'active')
    on conflict (user_id) do update set status = 'active'
      where public.memberships.status = 'pending_onboarding';

    insert into public.rate_limit_events (user_id, action)
    values (v_uid, 'open_signup_activated');
  else
    update public.memberships
    set status = 'active'
    where user_id = v_uid
      and status = 'pending_onboarding';
  end if;

  -- Create profile with auto-generated unique username if not already created
  select p.username into v_existing_username from public.profiles p where p.user_id = v_uid;
  if v_existing_username is null then
    v_username := private.generate_unique_username(v_display_name);
    insert into public.profiles (user_id, username, display_name, onboarding_completed_at, terms_accepted_at)
    values (v_uid, v_username, v_display_name, now(), case when v_terms_ok then now() else null end);
  else
    v_username := v_existing_username;
  end if;

  insert into public.user_settings (
    user_id, timezone, city, city_lat, city_lng, calculation_method, madhab
  )
  values (
    v_uid, v_timezone, v_city, v_city_lat, v_city_lng, v_method, v_madhab
  )
  on conflict (user_id) do nothing;

  -- Privacy defaults remain strictly all-OFF
  insert into public.privacy_settings (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  return jsonb_build_object(
    'status', 'active',
    'username', v_username,
    'already_active', false
  );
end;
$$;

revoke all on function public.register_and_activate_account(
  text, text, text, double precision, double precision, public.calculation_method, public.madhab, boolean
) from public, anon;
grant execute on function public.register_and_activate_account(
  text, text, text, double precision, double precision, public.calculation_method, public.madhab, boolean
) to authenticated;

-- 6. Database-level verified-email trigger for community write tables
-- Guarantees unverified sessions can NEVER follow, react, join/create circles, join/create challenges, or submit reports.
create or replace function private.trg_require_verified_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is not null and not private.is_email_confirmed(v_uid) then
    raise exception 'email_not_verified' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_follows_require_verified on public.follows;
create trigger trg_follows_require_verified
  before insert on public.follows
  for each row execute function private.trg_require_verified_email();

drop trigger if exists trg_reactions_require_verified on public.reactions;
create trigger trg_reactions_require_verified
  before insert on public.reactions
  for each row execute function private.trg_require_verified_email();

drop trigger if exists trg_circles_require_verified on public.circles;
create trigger trg_circles_require_verified
  before insert on public.circles
  for each row execute function private.trg_require_verified_email();

drop trigger if exists trg_circle_members_require_verified on public.circle_members;
create trigger trg_circle_members_require_verified
  before insert on public.circle_members
  for each row execute function private.trg_require_verified_email();

drop trigger if exists trg_challenges_require_verified on public.challenges;
create trigger trg_challenges_require_verified
  before insert on public.challenges
  for each row execute function private.trg_require_verified_email();

drop trigger if exists trg_challenge_members_require_verified on public.challenge_members;
create trigger trg_challenge_members_require_verified
  before insert on public.challenge_members
  for each row execute function private.trg_require_verified_email();

drop trigger if exists trg_reports_require_verified on public.reports;
create trigger trg_reports_require_verified
  before insert on public.reports
  for each row execute function private.trg_require_verified_email();

-- 7. Upgrade trust-requiring RPCs to enforce verified email ownership server-side
-- 7a. set_my_privacy: turning sharing OFF is always allowed; turning ANY flag ON requires confirmed email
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
  v_enabling_any boolean;
  v_row public.privacy_settings;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  v_enabling_any := coalesce(p_directory_visible, false)
    or coalesce(p_share_daily_count, false)
    or coalesce(p_share_prayer_indicators, false)
    or coalesce(p_share_weekly_summary, false)
    or coalesce(p_share_monthly_summary, false)
    or coalesce(p_share_current_streak, false);

  if v_enabling_any and not private.is_email_confirmed(v_uid) then
    raise exception 'email_not_verified' using errcode = '42501';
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

-- 7b. Community directory requires verified active member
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

  if not private.is_email_confirmed(v_uid) then
    raise exception 'email_not_verified' using errcode = '42501';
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

-- 7c. Member profile lookup requires verified active member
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

  if not private.is_email_confirmed(v_uid) then
    raise exception 'email_not_verified' using errcode = '42501';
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

-- 7d. Circle progress read requires verified active member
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

  if not private.is_email_confirmed(v_uid) then
    raise exception 'email_not_verified' using errcode = '42501';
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

-- 7e. Sensitive account operations (export & deletion) require verified email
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

  if not private.is_email_confirmed(v_uid) then
    raise exception 'email_not_verified' using errcode = '42501';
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

  if not private.is_email_confirmed(v_uid) then
    raise exception 'email_not_verified' using errcode = '42501';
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

