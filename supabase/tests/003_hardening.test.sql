-- Grants and per-user row limits.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(7);

select is(
  (select count(*)::int from information_schema.role_table_grants
   where table_schema = 'public' and grantee in ('anon', 'authenticated')
     and privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES')),
  0, 'browser roles never hold TRUNCATE, TRIGGER or REFERENCES');
select is(
  (select count(*)::int from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'anon'),
  0, 'anon has no table access at all');
select is(
  (select count(*)::int from pg_class
   where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  0, 'every table has row level security');

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'cap-a@example.com'),
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'cap-b@example.com');

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-0000000000c1","role":"authenticated"}';
select lives_ok(
  $$insert into public.saved_searches (user_id, name, query)
    select 'aaaaaaaa-0000-4000-8000-0000000000c1', 's' || g, 'q' from generate_series(1, 50) g$$,
  'a user can save 50 searches');
select throws_ok(
  $$insert into public.saved_searches (user_id, name, query) values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'one more', 'q')$$,
  'P0001', null, 'the 51st is refused');
insert into public.search_history (user_id, query)
  select 'aaaaaaaa-0000-4000-8000-0000000000c1', 'q' || g from generate_series(1, 2005) g;
select is((select count(*)::int from public.search_history), 2000, 'old history is trimmed');

set local request.jwt.claims = '{"sub":"bbbbbbbb-0000-4000-8000-0000000000c2","role":"authenticated"}';
select lives_ok(
  $$insert into public.saved_searches (user_id, name, query) values ('bbbbbbbb-0000-4000-8000-0000000000c2', 'mine', 'q')$$,
  'one user''s limit does not affect another');

select * from finish();
rollback;
