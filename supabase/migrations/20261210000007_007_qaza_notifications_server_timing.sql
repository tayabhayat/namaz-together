-- Migration 007: Private Qaza Records, Notifications & Authoritative Server-Side Prayer Start-Time Validation
-- Resolves Phase 3 limitation: current-day 'prayed' and 'missed' logging is validated server-side against
-- authoritative NOAA solar astronomy + user's configured coordinates, timezone, calculation method, and madhab.
-- Never trusts frontend clocks or client-supplied prayer times.

-- =============================================================================
-- 1. SERVER-SIDE AUTHORITATIVE PRAYER START-TIME ENGINE (Pure PL/pgSQL)
-- =============================================================================
create or replace function private.calculate_prayer_start_utc(
  p_local_date date,
  p_lat double precision,
  p_lng double precision,
  p_tz text,
  p_method public.calculation_method,
  p_madhab public.madhab,
  p_prayer public.prayer_name
)
returns timestamptz
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_y integer := extract(year from p_local_date)::integer;
  v_m integer := extract(month from p_local_date)::integer;
  v_d integer := extract(day from p_local_date)::integer;
  v_a integer;
  v_b integer;
  v_jd double precision;
  v_t double precision;
  v_l0 double precision;
  v_m_anom double precision;
  v_e double precision;
  v_c double precision;
  v_true_long double precision;
  v_omega double precision;
  v_app_long double precision;
  v_obliq double precision;
  v_decl double precision;
  v_y_eq double precision;
  v_eq_time_min double precision;
  v_solar_noon_utc_hours double precision;
  v_fajr_angle double precision;
  v_isha_angle double precision;
  v_isha_interval_min double precision := null;
  v_shadow_factor double precision;
  v_asr_angle double precision;
  v_cos_ha double precision;
  v_ha_hours double precision;
  v_target_utc_hours double precision;
  v_utc_midnight timestamptz;
  v_result timestamptz;
  v_local_midnight timestamptz;
  v_local_end timestamptz;
begin
  if p_lat is null or p_lng is null then
    return null;
  end if;

  -- Julian Day at 0h UT for nominal local_date
  if v_m <= 2 then
    v_y := v_y - 1;
    v_m := v_m + 12;
  end if;
  v_a := floor(v_y / 100.0)::integer;
  v_b := 2 - v_a + floor(v_a / 4.0)::integer;
  v_jd := floor(365.25 * (v_y + 4716)) + floor(30.6001 * (v_m + 1)) + v_d + v_b - 1524.5;

  -- Evaluate solar position near local solar noon (JD + 0.5 - lng/360)
  v_t := ((v_jd + 0.5 - (p_lng / 360.0)) - 2451545.0) / 36525.0;

  -- Geometric mean longitude & mean anomaly (degrees)
  v_l0 := (280.46646 + v_t * (36000.76983 + 0.0003032 * v_t));
  v_l0 := v_l0 - 360.0 * floor(v_l0 / 360.0);
  v_m_anom := 357.52911 + v_t * (35999.05029 - 0.0001537 * v_t);
  v_e := 0.016708634 - v_t * (0.000042037 + 0.0000001267 * v_t);

  -- Sun equation of center & true longitude
  v_c := sin(radians(v_m_anom)) * (1.914602 - v_t * (0.004817 + 0.000014 * v_t))
       + sin(radians(2.0 * v_m_anom)) * (0.019993 - 0.000101 * v_t)
       + sin(radians(3.0 * v_m_anom)) * 0.000289;
  v_true_long := v_l0 + v_c;
  v_omega := 125.04 - 1934.136 * v_t;
  v_app_long := v_true_long - 0.00569 - 0.00478 * sin(radians(v_omega));

  -- Mean & corrected obliquity of ecliptic (degrees)
  v_obliq := 23.0 + (26.0 + ((21.448 - v_t * (46.815 + v_t * (0.00059 - v_t * 0.001813))) / 60.0)) / 60.0;
  v_obliq := v_obliq + 0.00256 * cos(radians(v_omega));

  -- Solar declination (radians)
  v_decl := asin(sin(radians(v_obliq)) * sin(radians(v_app_long)));

  -- Equation of Time (minutes)
  v_y_eq := power(tan(radians(v_obliq / 2.0)), 2);
  v_eq_time_min := 4.0 * degrees(
    v_y_eq * sin(2.0 * radians(v_l0))
    - 2.0 * v_e * sin(radians(v_m_anom))
    + 4.0 * v_e * v_y_eq * sin(radians(v_m_anom)) * cos(2.0 * radians(v_l0))
    - 0.5 * v_y_eq * v_y_eq * sin(4.0 * radians(v_l0))
    - 1.25 * v_e * v_e * sin(2.0 * radians(v_m_anom))
  );

  -- Solar noon in UTC hours
  v_solar_noon_utc_hours := 12.0 - (p_lng / 15.0) - (v_eq_time_min / 60.0);

  -- Method parameters matching batoulapps/adhan-js
  case p_method
    when 'Karachi' then v_fajr_angle := 18.0; v_isha_angle := 18.0;
    when 'MuslimWorldLeague' then v_fajr_angle := 18.0; v_isha_angle := 17.0;
    when 'Egyptian' then v_fajr_angle := 19.5; v_isha_angle := 17.5;
    when 'UmmAlQura' then v_fajr_angle := 18.5; v_isha_angle := 0.0; v_isha_interval_min := 90.0;
    when 'NorthAmerica' then v_fajr_angle := 15.0; v_isha_angle := 15.0;
    when 'Dubai' then v_fajr_angle := 18.2; v_isha_angle := 18.2;
    when 'Kuwait' then v_fajr_angle := 18.0; v_isha_angle := 17.5;
    when 'Qatar' then v_fajr_angle := 18.0; v_isha_angle := 0.0; v_isha_interval_min := 90.0;
    when 'Singapore' then v_fajr_angle := 20.0; v_isha_angle := 18.0;
    when 'Tehran' then v_fajr_angle := 17.7; v_isha_angle := 14.0;
    when 'Turkey' then v_fajr_angle := 18.0; v_isha_angle := 17.0;
    else v_fajr_angle := 18.0; v_isha_angle := 18.0;
  end case;

  if p_prayer = 'dhuhr' then
    v_target_utc_hours := v_solar_noon_utc_hours;
  elsif p_prayer = 'fajr' then
    v_cos_ha := (sin(radians(-v_fajr_angle)) - sin(radians(p_lat)) * sin(v_decl))
              / nullif(cos(radians(p_lat)) * cos(v_decl), 0);
    if v_cos_ha is null or v_cos_ha < -1.0 or v_cos_ha > 1.0 then
      -- High-latitude fallback: Middle of the Night (allow logging after local midnight)
      v_local_midnight := (p_local_date::timestamp at time zone p_tz);
      return v_local_midnight;
    end if;
    v_ha_hours := degrees(acos(v_cos_ha)) / 15.0;
    v_target_utc_hours := v_solar_noon_utc_hours - v_ha_hours;
  elsif p_prayer = 'asr' then
    v_shadow_factor := case when p_madhab = 'Hanafi' then 2.0 else 1.0 end;
    v_asr_angle := degrees(atan(1.0 / (v_shadow_factor + tan(abs(radians(p_lat) - v_decl)))));
    v_cos_ha := (sin(radians(v_asr_angle)) - sin(radians(p_lat)) * sin(v_decl))
              / nullif(cos(radians(p_lat)) * cos(v_decl), 0);
    if v_cos_ha is null or v_cos_ha < -1.0 or v_cos_ha > 1.0 then
      return (p_local_date::timestamp at time zone p_tz);
    end if;
    v_ha_hours := degrees(acos(v_cos_ha)) / 15.0;
    v_target_utc_hours := v_solar_noon_utc_hours + v_ha_hours;
  elsif p_prayer = 'maghrib' then
    v_cos_ha := (sin(radians(-0.8333)) - sin(radians(p_lat)) * sin(v_decl))
              / nullif(cos(radians(p_lat)) * cos(v_decl), 0);
    if v_cos_ha is null or v_cos_ha < -1.0 or v_cos_ha > 1.0 then
      return (p_local_date::timestamp at time zone p_tz);
    end if;
    v_ha_hours := degrees(acos(v_cos_ha)) / 15.0;
    v_target_utc_hours := v_solar_noon_utc_hours + v_ha_hours;
  else
    -- Isha
    if v_isha_interval_min is not null then
      v_cos_ha := (sin(radians(-0.8333)) - sin(radians(p_lat)) * sin(v_decl))
                / nullif(cos(radians(p_lat)) * cos(v_decl), 0);
      if v_cos_ha is null or v_cos_ha < -1.0 or v_cos_ha > 1.0 then
        return (p_local_date::timestamp at time zone p_tz);
      end if;
      v_ha_hours := degrees(acos(v_cos_ha)) / 15.0;
      v_target_utc_hours := v_solar_noon_utc_hours + v_ha_hours + (v_isha_interval_min / 60.0);
    else
      v_cos_ha := (sin(radians(-v_isha_angle)) - sin(radians(p_lat)) * sin(v_decl))
                / nullif(cos(radians(p_lat)) * cos(v_decl), 0);
      if v_cos_ha is null or v_cos_ha < -1.0 or v_cos_ha > 1.0 then
        return (p_local_date::timestamp at time zone p_tz);
      end if;
      v_ha_hours := degrees(acos(v_cos_ha)) / 15.0;
      v_target_utc_hours := v_solar_noon_utc_hours + v_ha_hours;
    end if;
  end if;

  v_utc_midnight := (p_local_date::timestamp at time zone 'UTC');
  v_result := v_utc_midnight + make_interval(secs => v_target_utc_hours * 3600.0);

  -- Sanity clamp within nominal local day boundaries so edge longitudes stay on p_local_date
  v_local_midnight := (p_local_date::timestamp at time zone p_tz);
  v_local_end := ((p_local_date + 1)::timestamp at time zone p_tz);
  if v_result < v_local_midnight then
    v_result := v_local_midnight;
  elsif v_result > v_local_end then
    v_result := v_local_end;
  end if;

  return v_result;
end;
$$;

-- Upgrade upsert_my_prayer to enforce server-side prayer start-time validation for current-day prayed/missed
-- Allows 2-minute tolerance for minor astronomical rounding differences vs Adhan JS.
-- Excused status is permitted on today (never future dates) because exemptions are known at start of day.
create or replace function public.upsert_my_prayer(
  p_local_date date,
  p_prayer public.prayer_name,
  p_status public.prayer_status
)
returns public.prayer_logs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_settings public.user_settings;
  v_tz text;
  v_today date;
  v_start_utc timestamptz;
  v_row public.prayer_logs;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_local_date is null or p_prayer is null or p_status is null then
    raise exception 'invalid_prayer_input' using errcode = '22023';
  end if;

  select * into v_settings from public.user_settings where user_id = v_uid;
  v_tz := coalesce(nullif(trim(v_settings.timezone), ''), 'Asia/Karachi');
  v_today := (now() at time zone v_tz)::date;

  if p_local_date > v_today then
    raise exception 'future_date_not_allowed' using errcode = '22023';
  end if;

  -- Authoritative server-side start-time enforcement for today's 'prayed' and 'missed' statuses
  if p_local_date = v_today
     and p_status in ('prayed', 'missed')
     and v_settings.city_lat is not null
     and v_settings.city_lng is not null then
    v_start_utc := private.calculate_prayer_start_utc(
      p_local_date,
      v_settings.city_lat,
      v_settings.city_lng,
      v_tz,
      coalesce(v_settings.calculation_method, 'Karachi'),
      coalesce(v_settings.madhab, 'Hanafi'),
      p_prayer
    );

    if v_start_utc is not null and now() < (v_start_utc - interval '2 minutes') then
      raise exception 'prayer_not_started_yet' using errcode = '22023';
    end if;
  end if;

  insert into public.prayer_logs (user_id, local_date, prayer, status, timezone_at_entry)
  values (v_uid, p_local_date, p_prayer, p_status, v_tz)
  on conflict (user_id, local_date, prayer) do update
    set status = excluded.status,
        timezone_at_entry = excluded.timezone_at_entry,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

-- Expose caller's own server-calculated prayer start times for a date (authoritative, never trusts client clock)
create or replace function public.get_my_server_prayer_times(p_local_date date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_s public.user_settings;
  v_tz text;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_s from public.user_settings where user_id = v_uid;
  v_tz := coalesce(nullif(trim(v_s.timezone), ''), 'Asia/Karachi');

  return jsonb_build_object(
    'server_now_utc', now(),
    'local_date', p_local_date,
    'timezone', v_tz,
    'fajr', private.calculate_prayer_start_utc(p_local_date, v_s.city_lat, v_s.city_lng, v_tz, coalesce(v_s.calculation_method, 'Karachi'), coalesce(v_s.madhab, 'Hanafi'), 'fajr'),
    'dhuhr', private.calculate_prayer_start_utc(p_local_date, v_s.city_lat, v_s.city_lng, v_tz, coalesce(v_s.calculation_method, 'Karachi'), coalesce(v_s.madhab, 'Hanafi'), 'dhuhr'),
    'asr', private.calculate_prayer_start_utc(p_local_date, v_s.city_lat, v_s.city_lng, v_tz, coalesce(v_s.calculation_method, 'Karachi'), coalesce(v_s.madhab, 'Hanafi'), 'asr'),
    'maghrib', private.calculate_prayer_start_utc(p_local_date, v_s.city_lat, v_s.city_lng, v_tz, coalesce(v_s.calculation_method, 'Karachi'), coalesce(v_s.madhab, 'Hanafi'), 'maghrib'),
    'isha', private.calculate_prayer_start_utc(p_local_date, v_s.city_lat, v_s.city_lng, v_tz, coalesce(v_s.calculation_method, 'Karachi'), coalesce(v_s.madhab, 'Hanafi'), 'isha')
  );
end;
$$;

revoke all on function public.get_my_server_prayer_times(date) from public, anon;
grant execute on function public.get_my_server_prayer_times(date) to authenticated;

-- =============================================================================
-- 2. PRIVATE QAZA RECORDS (Strictly owner-only; independent from prayer_logs)
-- =============================================================================
create table public.qaza_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  prayer public.prayer_name not null,
  original_date date,
  completed_at timestamptz,
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_qaza_records_user_status on public.qaza_records (user_id, completed_at, created_at desc);

create trigger trg_qaza_records_updated_at
  before update on public.qaza_records
  for each row execute function private.set_updated_at();

alter table public.qaza_records enable row level security;
revoke all on table public.qaza_records from public, anon, authenticated;
grant select on table public.qaza_records to authenticated;

create policy qaza_records_select_own_active
  on public.qaza_records
  for select
  to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_member()));

create or replace function public.add_my_qaza(
  p_prayer public.prayer_name,
  p_original_date date default null,
  p_note text default ''
)
returns public.qaza_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.qaza_records;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.qaza_records (user_id, prayer, original_date, note)
  values (v_uid, p_prayer, p_original_date, trim(coalesce(p_note, '')))
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.add_my_qaza(public.prayer_name, date, text) from public, anon;
grant execute on function public.add_my_qaza(public.prayer_name, date, text) to authenticated;

create or replace function public.set_my_qaza_completed(
  p_qaza_id uuid,
  p_completed boolean
)
returns public.qaza_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.qaza_records;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.qaza_records
  set completed_at = case when p_completed then now() else null end
  where id = p_qaza_id and user_id = v_uid
  returning * into v_row;

  if not found then
    raise exception 'qaza_not_found' using errcode = 'P0002';
  end if;

  return v_row;
end;
$$;

revoke all on function public.set_my_qaza_completed(uuid, boolean) from public, anon;
grant execute on function public.set_my_qaza_completed(uuid, boolean) to authenticated;

create or replace function public.delete_my_qaza(p_qaza_id uuid)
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

  delete from public.qaza_records
  where id = p_qaza_id and user_id = v_uid;
  return found;
end;
$$;

revoke all on function public.delete_my_qaza(uuid) from public, anon;
grant execute on function public.delete_my_qaza(uuid) to authenticated;

-- =============================================================================
-- 3. IN-APP NOTIFICATIONS (No private worship details of other users)
-- =============================================================================
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 40),
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 300),
  link_path text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_notifications_user_created on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
revoke all on table public.notifications from public, anon, authenticated;
grant select on table public.notifications to authenticated;

create policy notifications_select_own_active
  on public.notifications
  for select
  to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_member()));

-- Trigger: generate a safe encouragement notification when a supportive reaction is sent
create or replace function private.notify_on_reaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender_name text;
  v_label text;
begin
  select p.display_name into v_sender_name from public.profiles p where p.user_id = new.sender_id;

  v_label := case new.kind
    when 'dua' then 'a dua'
    when 'mashallah' then 'MashaAllah'
    when 'keep_going' then 'encouragement to keep going'
    else 'supportive encouragement'
  end;

  insert into public.notifications (user_id, kind, title, body, link_path)
  values (
    new.recipient_id,
    'reaction',
    'Supportive encouragement received',
    coalesce(v_sender_name, 'A member') || ' sent you ' || v_label || '.',
    '/community'
  );

  return new;
end;
$$;

create trigger trg_reactions_notify
  after insert on public.reactions
  for each row execute function private.notify_on_reaction();

create or replace function public.mark_notification_read(p_notification_id uuid)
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

  update public.notifications
  set read_at = now()
  where id = p_notification_id and user_id = v_uid and read_at is null;
  return found;
end;
$$;

revoke all on function public.mark_notification_read(uuid) from public, anon;
grant execute on function public.mark_notification_read(uuid) to authenticated;

create or replace function public.mark_all_notifications_read()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_count integer;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.notifications
  set read_at = now()
  where user_id = v_uid and read_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.mark_all_notifications_read() from public, anon;
grant execute on function public.mark_all_notifications_read() to authenticated;

