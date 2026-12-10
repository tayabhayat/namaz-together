-- pgTAP database-level RLS & authorization tests for Migration 001
begin;
select plan(12);

-- Verify RLS is enabled on every public table in Migration 001
select is_empty(
  $$select tablename::text from pg_tables where schemaname = 'public' and rowsecurity = false order by tablename$$,
  'All public tables have RLS enabled'
);

-- Verify private avatars bucket is non-public with 2 MiB limit
select is(
  (select public from storage.buckets where id = 'avatars'),
  false,
  'avatars storage bucket is private'
);

select is(
  (select file_size_limit from storage.buckets where id = 'avatars'),
  2097152::bigint,
  'avatars storage bucket enforces 2 MiB size limit'
);

-- Verify default registration mode is open (invite_only remains an admin toggle)
select is(
  public.get_registration_mode(),
  'open'::public.registration_mode,
  'default registration_mode is open'
);

-- Verify anon has ZERO table privileges on public tables
select is(
  (
    select count(*)::int
    from information_schema.role_table_grants
    where grantee = 'anon' and table_schema = 'public'
  ),
  0,
  'anon role has zero direct table grants in public schema'
);

-- Verify authenticated cannot write to memberships, admin_roles, app_settings, registration_invites
select is(
  (
    select count(*)::int
    from information_schema.role_table_grants
    where grantee = 'authenticated'
      and table_schema = 'public'
      and table_name in ('memberships', 'admin_roles', 'app_settings', 'registration_invites', 'rate_limit_events')
      and privilege_type in ('INSERT', 'UPDATE', 'DELETE')
  ),
  0,
  'authenticated role has zero write grants on authorization/admin/invite tables'
);

-- Verify username validator rejects reserved names & uppercase
select is(private.is_valid_username('ahmad_lahore'), true, 'valid lowercase username accepted');
select is(private.is_valid_username('Ahmad'), false, 'uppercase username rejected by constraint helper');
select is(private.is_valid_username('admin'), false, 'reserved username rejected');
select is(private.is_valid_username('ab'), false, 'too-short username rejected');

-- Verify anon cannot call admin/member RPCs
set local role anon;
select throws_ok(
  $$select public.get_my_account_state()$$,
  '42501',
  null,
  'anon cannot execute get_my_account_state'
);
select throws_ok(
  $$select public.issue_registration_invite(24)$$,
  '42501',
  null,
  'anon cannot execute issue_registration_invite'
);

select * from finish();
rollback;

