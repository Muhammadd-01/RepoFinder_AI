-- RLS and grant tests: anonymous visitor, user A, user B, and the service role.
-- Runs in one transaction and rolls back, so nothing is left behind.
-- Run with: .venv\Scripts\python supabase\tests\run_db_tests.py

begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(40);

-- ---------------------------------------------------------------------------
-- Fixtures (as the migration owner)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'rls-test-a@example.com', '{"full_name":"User A","avatar_url":"https://avatars.githubusercontent.com/u/1"}'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'rls-test-b@example.com', '{}'),
  ('cccccccc-0000-4000-8000-000000000003', 'rls-test-c@example.com', '{"full_name":"User C","avatar_url":"javascript:alert(1)"}');

insert into public.bookmarks (id, user_id, repository_id, repository_full_name, repository_url, repository_name, owner_login, stars)
values ('bbbbbbbb-1111-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002',
        999999999999, 'facebook/react', 'https://github.com/facebook/react', 'react', 'facebook', 230000);

insert into public.collections (id, user_id, name)
values ('bbbbbbbb-2222-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'B private list');

insert into public.search_history (user_id, query, result_count)
values ('bbbbbbbb-0000-4000-8000-000000000002', 'b secret search', 3);

insert into public.repository_cache (github_repository_id, full_name, repository_data, expires_at)
values (999999999999, 'facebook/react', '{"id":999999999999}', now() + interval '1 hour');

-- ---------------------------------------------------------------------------
-- Sign-up trigger
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.profiles where id in (
  'aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000003')),
  3, 'trigger creates a profile for every new user');
select is((select count(*)::int from public.user_settings where user_id in (
  'aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-000000000003')),
  3, 'trigger creates settings for every new user');
select is((select full_name from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'User A', 'trigger copies full_name from metadata');
select is((select avatar_url from public.profiles where id = 'cccccccc-0000-4000-8000-000000000003'),
  null, 'trigger drops a non-https avatar instead of failing sign-up');

-- ---------------------------------------------------------------------------
-- Anonymous visitor: no access to any table
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select throws_ok('select * from public.bookmarks', '42501', null, 'anon cannot read bookmarks');
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from public.search_history', '42501', null, 'anon cannot read search history');
select throws_ok('select * from public.repository_cache', '42501', null, 'anon cannot read repository cache');
select throws_ok('select * from public.api_rate_limits', '42501', null, 'anon cannot read rate limits');
select throws_ok('select * from public.user_dashboard_stats', '42501', null, 'anon cannot read dashboard view');
select throws_ok(
  $$insert into public.bookmarks (user_id, repository_id, repository_full_name, repository_url, repository_name, owner_login)
    values ('bbbbbbbb-0000-4000-8000-000000000002', 1, 'a/b', 'https://github.com/a/b', 'b', 'a')$$,
  '42501', null, 'anon cannot insert bookmarks');
select throws_ok($$select * from public.check_rate_limit('x', 1, 60)$$, '42501', null, 'anon cannot call check_rate_limit');

reset role;

-- ---------------------------------------------------------------------------
-- User A
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';

select is((select count(*)::int from public.profiles), 1, 'A sees only their own profile');
select is((select count(*)::int from public.user_settings), 1, 'A sees only their own settings');
select is((select count(*)::int from public.bookmarks), 0, 'A cannot see B''s bookmarks');
select is((select count(*)::int from public.collections), 0, 'A cannot see B''s collections');
select is((select count(*)::int from public.search_history), 0, 'A cannot see B''s search history');

select lives_ok(
  $$insert into public.bookmarks (user_id, repository_id, repository_full_name, repository_url, repository_name, owner_login, stars)
    values ('aaaaaaaa-0000-4000-8000-000000000001', 70107786, 'vercel/next.js', 'https://github.com/vercel/next.js', 'next.js', 'vercel', 1)$$,
  'A can bookmark a repository for themselves');
select throws_ok(
  $$insert into public.bookmarks (user_id, repository_id, repository_full_name, repository_url, repository_name, owner_login)
    values ('bbbbbbbb-0000-4000-8000-000000000002', 2, 'a/c', 'https://github.com/a/c', 'c', 'a')$$,
  '42501', null, 'A cannot create a bookmark owned by B');
select throws_ok(
  $$update public.bookmarks set user_id = 'bbbbbbbb-0000-4000-8000-000000000002' where repository_full_name = 'vercel/next.js'$$,
  '42501', null, 'A cannot hand their bookmark over to B');
select throws_ok(
  $$insert into public.bookmarks (user_id, repository_id, repository_full_name, repository_url, repository_name, owner_login)
    values ('aaaaaaaa-0000-4000-8000-000000000001', 70107786, 'vercel/next.js', 'https://github.com/vercel/next.js', 'next.js', 'vercel')$$,
  '23505', null, 'A cannot bookmark the same repository twice');
select throws_ok(
  $$insert into public.bookmarks (user_id, repository_id, repository_full_name, repository_url, repository_name, owner_login)
    values ('aaaaaaaa-0000-4000-8000-000000000001', 3, 'bad name/x;rm', 'https://github.com/x', 'x', 'x')$$,
  '23514', null, 'malformed repository names are rejected');

-- Updates and deletes on B's rows silently match nothing; checked after reset role.
update public.bookmarks set personal_note = 'hijacked' where user_id = 'bbbbbbbb-0000-4000-8000-000000000002';
delete from public.bookmarks where user_id = 'bbbbbbbb-0000-4000-8000-000000000002';
update public.profiles set full_name = 'hijacked' where id = 'bbbbbbbb-0000-4000-8000-000000000002';

-- Collections: the composite FK blocks adding to someone else's collection
select throws_ok(
  $$insert into public.collection_repositories (collection_id, user_id, repository_full_name, repository_url)
    values ('bbbbbbbb-2222-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'a/b', 'https://github.com/a/b')$$,
  '23503', null, 'A cannot add a repository to B''s collection (composite FK)');
select throws_ok(
  $$insert into public.collection_repositories (collection_id, user_id, repository_full_name, repository_url)
    values ('bbbbbbbb-2222-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'a/b', 'https://github.com/a/b')$$,
  '42501', null, 'A cannot insert a collection row claiming to be B');

-- Column and table grants
select throws_ok($$insert into public.profiles (id) values ('aaaaaaaa-0000-4000-8000-000000000009')$$,
  '42501', null, 'A cannot insert profiles directly');
select throws_ok($$update public.profiles set created_at = now()$$,
  '42501', null, 'A cannot change profile timestamps');
select throws_ok($$update public.search_history set query = 'x'$$,
  '42501', null, 'search history cannot be edited');
select throws_ok('select * from public.repository_cache', '42501', null, 'A cannot read repository cache');
select throws_ok($$select * from public.check_rate_limit('x', 1, 60)$$, '42501', null, 'A cannot call check_rate_limit');

-- Settings
select lives_ok($$update public.user_settings set theme = 'light'$$, 'A can change their theme');
select throws_ok($$update public.user_settings set theme = 'neon'$$, '23514', null, 'invalid theme is rejected');

-- Dashboard views apply RLS as the caller
select is((select saved_repositories::int from public.user_dashboard_stats), 1,
  'dashboard counts only A''s bookmarks');

reset role;

-- ---------------------------------------------------------------------------
-- Back as owner: B's data is untouched
-- ---------------------------------------------------------------------------
select is((select personal_note from public.bookmarks where id = 'bbbbbbbb-1111-4000-8000-000000000001'),
  null, 'A''s update did not touch B''s bookmark');
select is((select count(*)::int from public.bookmarks where user_id = 'bbbbbbbb-0000-4000-8000-000000000002'),
  1, 'A''s delete did not remove B''s bookmark');
select is((select full_name from public.profiles where id = 'bbbbbbbb-0000-4000-8000-000000000002'),
  null, 'A''s update did not touch B''s profile');

-- ---------------------------------------------------------------------------
-- Service role: rate limiting works
-- ---------------------------------------------------------------------------
set local role service_role;
select is((select allowed from public.check_rate_limit('test:key', 1, 60)), true, 'first request within limit is allowed');
select is((select allowed from public.check_rate_limit('test:key', 1, 60)), false, 'request over the limit is refused');
select is((select count(*)::int from public.repository_cache where full_name = 'facebook/react'), 1,
  'service role can read the repository cache');
select lives_ok(
  $$update public.repository_cache set expires_at = now() + interval '2 hours' where full_name = 'facebook/react'$$,
  'service role can write the repository cache');
select is((select count(*)::int from public.bookmarks where user_id = 'bbbbbbbb-0000-4000-8000-000000000002'), 1,
  'service role can read user tables for maintenance');
reset role;

select * from finish();
rollback;
