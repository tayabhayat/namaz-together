-- pgTAP RLS, privilege, and server prayer timing verification for Migrations 004–008
begin;
select plan(17);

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
select throws_ok(
  $$select public.register_and_activate_account('Anon User', 'Asia/Karachi', 'Lahore, Pakistan', 31.5204, 74.3587, 'Karachi', 'Hanafi', true)$$,
  '42501',
  null,
  'anon cannot execute register_and_activate_account'
);

-- Verify unverified active member (email_confirmed_at IS NULL) is strictly blocked from community/sharing/export
reset role;
do $$
declare
  v_unverified_id uuid := '11111111-1111-4111-8111-111111111111';
begin
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (v_unverified_id, 'authenticated', 'authenticated', 'pgtap_unverified@local.test', 'x', null, '{}'::jsonb, '{}'::jsonb, now(), now());

  insert into public.memberships (user_id, status) values (v_unverified_id, 'active');
  insert into public.profiles (user_id, username, display_name, onboarding_completed_at)
  values (v_unverified_id, 'pgtap_unverified_usr', 'Unverified User', now());
  insert into public.user_settings (user_id) values (v_unverified_id);
  insert into public.privacy_settings (user_id) values (v_unverified_id);
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

select throws_ok(
  $$select public.set_my_privacy(true, false, false, false, false, false)$$,
  'email_not_verified',
  'unverified active member cannot enable privacy sharing flags'
);
select throws_ok(
  $$select * from public.list_community_directory(current_date)$$,
  'email_not_verified',
  'unverified active member cannot browse community directory'
);
select throws_ok(
  $$select public.create_circle('Blocked Unverified Circle')$$,
  'email_not_verified',
  'unverified active member cannot create private circles'
);
select throws_ok(
  $$select public.export_my_data()$$,
  'email_not_verified',
  'unverified active member cannot run sensitive data export'
);

select * from finish();
rollback;

