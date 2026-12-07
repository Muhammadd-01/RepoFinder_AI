-- RepoFinder AI: hardening.

-- Supabase's default grants gave these two tables TRUNCATE, TRIGGER and
-- REFERENCES as well. TRUNCATE ignores RLS, so take everything back and grant
-- only what the app uses.
revoke all on public.saved_searches, public.followed_repositories from authenticated;
grant select, insert, update, delete on public.saved_searches, public.followed_repositories to authenticated;

-- Future tables start with no access for browsers; each migration grants what it needs.
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Per-user row limits. The API has some limits too, but a signed-in user can
-- call Supabase directly with their own token, so the database enforces them.
-- ---------------------------------------------------------------------------

-- Refuses the insert once the user has tg_argv[0] rows.
create or replace function public.enforce_row_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count bigint;
begin
  execute format('select count(*) from %I.%I where user_id = $1', tg_table_schema, tg_table_name)
    into v_count using new.user_id;
  if v_count >= tg_argv[0]::bigint then
    raise exception 'row limit reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Keeps the newest tg_argv[0] rows, ordered by the column in tg_argv[1].
create or replace function public.trim_old_rows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  execute format(
    'delete from %1$I.%2$I where id in (select id from %1$I.%2$I where user_id = $1 order by %3$I desc offset $2)',
    tg_table_schema, tg_table_name, tg_argv[1]
  ) using new.user_id, tg_argv[0]::bigint;
  return null;
end;
$$;

revoke execute on function public.enforce_row_cap(), public.trim_old_rows() from public, anon, authenticated;

create or replace trigger bookmarks_row_cap before insert on public.bookmarks
  for each row execute function public.enforce_row_cap('5000');
create or replace trigger collections_row_cap before insert on public.collections
  for each row execute function public.enforce_row_cap('200');
create or replace trigger collection_repositories_row_cap before insert on public.collection_repositories
  for each row execute function public.enforce_row_cap('10000');
create or replace trigger saved_searches_row_cap before insert on public.saved_searches
  for each row execute function public.enforce_row_cap('50');
create or replace trigger followed_repositories_row_cap before insert on public.followed_repositories
  for each row execute function public.enforce_row_cap('100');

create or replace trigger search_history_trim after insert on public.search_history
  for each row execute function public.trim_old_rows('2000', 'created_at');
create or replace trigger recently_viewed_trim after insert on public.recently_viewed
  for each row execute function public.trim_old_rows('1000', 'viewed_at');
