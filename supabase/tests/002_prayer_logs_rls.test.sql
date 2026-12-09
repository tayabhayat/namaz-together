-- pgTAP database-level RLS & privilege tests for Migrations 002 & 003 (prayer_logs)
begin;
select plan(8);

-- All public tables still have RLS enabled
select is_empty(
  $$select tablename::text from pg_tables where schemaname = 'public' and rowsecurity = false$$,
  'All public tables including prayer_logs have RLS enabled'
);

-- Composite PK (user_id, local_date, prayer) prevents duplicate records
select col_is_pk(
  'public',
  'prayer_logs',
  array['user_id', 'local_date', 'prayer'],
  'prayer_logs enforces uniqueness via composite PK (user_id, local_date, prayer)'
);

-- anon has zero table grants on prayer_logs
select is(
  (
    select count(*)::int
    from information_schema.role_table_grants
    where grantee = 'anon'
      and table_schema = 'public'
      and table_name = 'prayer_logs'
  ),
  0,
  'anon role has zero table grants on prayer_logs'
);

-- authenticated has zero direct INSERT/UPDATE/DELETE grants on prayer_logs (mutations via RPC only)
select is(
  (
    select count(*)::int
    from information_schema.role_table_grants
    where grantee = 'authenticated'
      and table_schema = 'public'
      and table_name = 'prayer_logs'
      and privilege_type in ('INSERT', 'UPDATE', 'DELETE')
  ),
  0,
  'authenticated role cannot bypass prayer_logs RPCs via direct writes'
);

-- authenticated has SELECT grant on prayer_logs (filtered by active-member own-row RLS)
select ok(
  has_table_privilege('authenticated', 'public.prayer_logs', 'SELECT'),
  'authenticated role has SELECT privilege gated by RLS on prayer_logs'
);

-- anon cannot execute prayer RPCs
set local role anon;
select throws_ok(
  $$select public.upsert_my_prayer(current_date, 'fajr', 'prayed')$$,
  '42501',
  null,
  'anon cannot execute upsert_my_prayer'
);
select throws_ok(
  $$select public.clear_my_prayer(current_date, 'fajr')$$,
  '42501',
  null,
  'anon cannot execute clear_my_prayer'
);
select throws_ok(
  $$select * from public.list_my_prayers(current_date - 7, current_date)$$,
  '42501',
  null,
  'anon cannot execute list_my_prayers'
);

select * from finish();
rollback;

