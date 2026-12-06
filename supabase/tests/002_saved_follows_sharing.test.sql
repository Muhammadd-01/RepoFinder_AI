-- RLS tests for saved_searches, followed_repositories and collection sharing.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(11);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'rls2-a@example.com'),
  ('bbbbbbbb-0000-4000-8000-0000000000b2', 'rls2-b@example.com');

insert into public.saved_searches (user_id, name, query)
values ('bbbbbbbb-0000-4000-8000-0000000000b2', 'B search', 'b secret query');
insert into public.followed_repositories (user_id, repository_full_name)
values ('bbbbbbbb-0000-4000-8000-0000000000b2', 'facebook/react');
insert into public.collections (id, user_id, name, is_public, share_slug)
values ('bbbbbbbb-3333-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-0000000000b2', 'B shared', true, 'abcdef123456');

-- Anonymous
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok('select * from public.saved_searches', '42501', null, 'anon cannot read saved searches');
select throws_ok('select * from public.followed_repositories', '42501', null, 'anon cannot read follows');
select throws_ok('select * from public.collections', '42501', null, 'anon cannot read collections, even public ones');

-- User A
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.saved_searches), 0, 'A sees none of B''s saved searches');
select is((select count(*)::int from public.followed_repositories), 0, 'A sees none of B''s follows');
select is((select count(*)::int from public.collections), 0, 'A cannot read B''s collection even when it is public');
select throws_ok(
  $$insert into public.saved_searches (user_id, name, query) values ('bbbbbbbb-0000-4000-8000-0000000000b2', 'x', 'y')$$,
  '42501', null, 'A cannot create a saved search for B');
select lives_ok(
  $$insert into public.followed_repositories (user_id, repository_full_name) values ('aaaaaaaa-0000-4000-8000-0000000000a1', 'vitejs/vite')$$,
  'A can follow a repository');
select throws_ok(
  $$insert into public.followed_repositories (user_id, repository_full_name) values ('aaaaaaaa-0000-4000-8000-0000000000a1', 'not a repo')$$,
  '23514', null, 'follows reject invalid repository names');
update public.saved_searches set name = 'hijacked';
reset role;
select is((select name from public.saved_searches where user_id = 'bbbbbbbb-0000-4000-8000-0000000000b2'),
  'B search', 'A''s update did not touch B''s saved search');
select throws_ok(
  $$update public.collections set share_slug = 'BAD-SLUG' where id = 'bbbbbbbb-3333-4000-8000-000000000001'$$,
  '23514', null, 'share slugs must be lowercase letters and digits');

select * from finish();
rollback;
