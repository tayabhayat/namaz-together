-- Migration 002: Prayer Logs Schema, Constraints & Timezone-Aware Date Guards
-- Absence of a row represents the 'unlogged' state. Never auto-classify unlogged as missed.

create type public.prayer_name as enum ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha');
create type public.prayer_status as enum ('prayed', 'missed', 'excused');

create table public.prayer_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null,
  prayer public.prayer_name not null,
  status public.prayer_status not null,
  timezone_at_entry text not null default 'Asia/Karachi',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, local_date, prayer),
  constraint chk_prayer_logs_min_date check (local_date >= date '1950-01-01')
);

-- Optimized index for range queries, history calendar, streaks, and analytics
create index idx_prayer_logs_user_date_desc
  on public.prayer_logs (user_id, local_date desc);

-- Validate timezone_at_entry and enforce non-future local date at the table boundary
create or replace function private.validate_prayer_log_entry()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_today date;
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone_at_entry) then
    raise exception 'invalid_timezone' using errcode = '22023';
  end if;

  v_today := (now() at time zone new.timezone_at_entry)::date;
  if new.local_date > v_today then
    raise exception 'future_date_not_allowed' using errcode = '22023';
  end if;

  return new;
end;
$$;

create trigger trg_prayer_logs_validate_entry
  before insert or update on public.prayer_logs
  for each row execute function private.validate_prayer_log_entry();

create trigger trg_prayer_logs_updated_at
  before update on public.prayer_logs
  for each row execute function private.set_updated_at();

-- Deny by default
alter table public.prayer_logs enable row level security;
revoke all on table public.prayer_logs from public, anon, authenticated;

