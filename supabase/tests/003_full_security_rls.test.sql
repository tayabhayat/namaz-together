-- pgTAP RLS, privilege, and server prayer timing verification for Migrations 004–008
begin;
select plan(12);

-- Every single table in public schema has RLS enabled
select is_empty(
  $$select tablename::text from pg_tables where schemaname = 'public' and rowsecurity = false order by tablename$$,
  'ALL public tables (001–008) have RLS enabled'
);

-- anon has ZERO table grants across the entire public schema
select is(
  (
    select count(*)::int
    from information_schema.role_table_grants
    where grantee = 'anon' and table_schema = 'public'
  ),
  0,
  'anon role has zero direct table privileges in public schema'
);

-- authenticated has ZERO direct write grants on sensitive social/circle/qaza/admin/audit tables
select is(
  (
    select count(*)::int
    from information_schema.role_table_grants
    where grantee = 'authenticated'
      and table_schema = 'public'
      and table_name in (
        'follows', 'blocks', 'circles', 'circle_members', 'circle_invites',
        'reactions', 'challenges', 'challenge_members', 'qaza_records',
        'notifications', 'announcements', 'reports', 'audit_logs'
      )
      and privilege_type in ('INSERT', 'UPDATE', 'DELETE')
  ),
  0,
  'authenticated role has zero direct write grants on Phase 4-6 tables (RPC-only writes)'
);

-- Verify server-side astronomical prayer start times for Lahore, Pakistan (Karachi / Hanafi) are strictly ordered:
-- Fajr < Dhuhr < Asr < Maghrib < Isha
select ok(
  private.calculate_prayer_start_utc('2026-12-10', 31.5204, 74.3587, 'Asia/Karachi', 'Karachi', 'Hanafi', 'fajr')
  < private.calculate_prayer_start_utc('2026-12-10', 31.5204, 74.3587, 'Asia/Karachi', 'Karachi', 'Hanafi', 'dhuhr'),
  'Server prayer timing: Fajr < Dhuhr in Lahore'
);

select ok(
  private.calculate_prayer_start_utc('2026-12-10', 31.5204, 74.3587, 'Asia/Karachi', 'Karachi', 'Hanafi', 'dhuhr')
  < private.calculate_prayer_start_utc('2026-12-10', 31.5204, 74.3587, 'Asia/Karachi', 'Karachi', 'Hanafi', 'asr'),
  'Server prayer timing: Dhuhr < Asr in Lahore'
);

select ok(
  private.calculate_prayer_start_utc('2026-12-10', 31.5204, 74.3587, 'Asia/Karachi', 'Karachi', 'Hanafi', 'asr')
  < private.calculate_prayer_start_utc('2026-12-10', 31.5204, 74.3587, 'Asia/Karachi', 'Karachi', 'Hanafi', 'maghrib'),
  'Server prayer timing: Asr < Maghrib in Lahore'
);

select ok(
  private.calculate_prayer_start_utc('2026-12-10', 31.5204, 74.3587, 'Asia/Karachi', 'Karachi', 'Hanafi', 'maghrib')
  < private.calculate_prayer_start_utc('2026-12-10', 31.5204, 74.3587, 'Asia/Karachi', 'Karachi', 'Hanafi', 'isha'),
  'Server prayer timing: Maghrib < Isha in Lahore'
);

-- Verify Hanafi Asr is strictly later than Shafi Asr on the same day
select ok(
  private.calculate_prayer_start_utc('2026-12-10', 31.5204, 74.3587, 'Asia/Karachi', 'Karachi', 'Hanafi', 'asr')
  > private.calculate_prayer_start_utc('2026-12-10', 31.5204, 74.3587, 'Asia/Karachi', 'Karachi', 'Shafi', 'asr'),
  'Server prayer timing: Hanafi Asr is later than Shafi Asr'
);

-- Verify anon cannot invoke Phase 4–6 RPCs
set local role anon;
select throws_ok(
  $$select * from public.list_community_directory(current_date)$$,
  '42501',
  null,
  'anon cannot execute list_community_directory'
);
select throws_ok(
  $$select public.create_circle('Test Circle')$$,
  '42501',
  null,
  'anon cannot execute create_circle'
);
select throws_ok(
  $$select public.admin_get_aggregate_metrics()$$,
  '42501',
  null,
  'anon cannot execute admin_get_aggregate_metrics'
);
select throws_ok(
  $$select public.export_my_data()$$,
  '42501',
  null,
  'anon cannot execute export_my_data'
);

select * from finish();
rollback;

