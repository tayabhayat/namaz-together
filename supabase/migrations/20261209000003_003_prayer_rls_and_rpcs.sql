-- Migration 003: Prayer Logs RLS Policies & Validated Own-Write/Read RPCs
-- Security model:
-- - Direct SELECT granted only to own active-member rows via RLS.
-- - Direct INSERT/UPDATE/DELETE revoked; all mutations flow through validated SECURITY DEFINER RPCs
--   that bind user_id from auth.uid(), verify active membership, snapshot user timezone, and reject future dates.

grant select on table public.prayer_logs to authenticated;

create policy prayer_logs_select_own_active
  on public.prayer_logs
  for select
  to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_member()));

-- Upsert a single prayer log idempotently and safely under concurrent writes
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
  v_tz text;
  v_today date;
  v_row public.prayer_logs;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_local_date is null or p_prayer is null or p_status is null then
    raise exception 'invalid_prayer_input' using errcode = '22023';
  end if;

  select us.timezone
  into v_tz
  from public.user_settings us
  where us.user_id = v_uid;

  v_tz := coalesce(nullif(trim(v_tz), ''), 'Asia/Karachi');
  v_today := (now() at time zone v_tz)::date;

  if p_local_date > v_today then
    raise exception 'future_date_not_allowed' using errcode = '22023';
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

revoke all on function public.upsert_my_prayer(date, public.prayer_name, public.prayer_status)
  from public, anon;
grant execute on function public.upsert_my_prayer(date, public.prayer_name, public.prayer_status)
  to authenticated;

-- Clear a prayer record back to the unlogged (absent) state
create or replace function public.clear_my_prayer(
  p_local_date date,
  p_prayer public.prayer_name
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_deleted integer;
begin
  if v_uid is null or not private.is_active_member() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_local_date is null or p_prayer is null then
    raise exception 'invalid_prayer_input' using errcode = '22023';
  end if;

  delete from public.prayer_logs
  where user_id = v_uid
    and local_date = p_local_date
    and prayer = p_prayer;

  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

revoke all on function public.clear_my_prayer(date, public.prayer_name) from public, anon;
grant execute on function public.clear_my_prayer(date, public.prayer_name) to authenticated;

-- List own prayer logs within a bounded date range (max 366 days inclusive)
create or replace function public.list_my_prayers(
  p_start_date date,
  p_end_date date
)
returns setof public.prayer_logs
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

  if p_start_date is null or p_end_date is null or p_end_date < p_start_date then
    raise exception 'invalid_date_range' using errcode = '22023';
  end if;

  if (p_end_date - p_start_date) > 366 then
    raise exception 'date_range_too_large' using errcode = '22023';
  end if;

  return query
  select pl.*
  from public.prayer_logs pl
  where pl.user_id = v_uid
    and pl.local_date >= p_start_date
    and pl.local_date <= p_end_date
  order by pl.local_date desc, pl.prayer asc;
end;
$$;

revoke all on function public.list_my_prayers(date, date) from public, anon;
grant execute on function public.list_my_prayers(date, date) to authenticated;

