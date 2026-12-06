-- RepoFinder AI: security.
-- RLS policies, least-privilege grants, the sign-up trigger, the rate-limit
-- function and dashboard views.
--
-- Supabase grants ALL on new public tables to anon and authenticated by
-- default. We revoke that and grant back only what each table needs; RLS then
-- limits rows to the signed-in user. Any future migration that adds a table
-- must do the same.

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

revoke all on table
  public.profiles,
  public.bookmarks,
  public.collections,
  public.collection_repositories,
  public.search_history,
  public.recently_viewed,
  public.repository_cache,
  public.user_settings,
  public.api_rate_limits
from anon, authenticated;

-- profiles: read own row, edit only display fields (rows come from the trigger)
grant select on public.profiles to authenticated;
grant update (username, full_name, avatar_url) on public.profiles to authenticated;

grant select, insert, update, delete on public.bookmarks to authenticated;
grant select, insert, update, delete on public.collections to authenticated;
grant select, insert, update, delete on public.collection_repositories to authenticated;
grant select, insert, delete on public.search_history to authenticated;
grant select, insert, update, delete on public.recently_viewed to authenticated;

-- user_settings: read own row, edit only preference fields (row comes from the trigger)
grant select on public.user_settings to authenticated;
grant update (theme, preferred_view, default_sort) on public.user_settings to authenticated;

-- repository_cache and api_rate_limits: no grants. Only the backend's
-- service role (which bypasses RLS) reads and writes them.

revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles                enable row level security;
alter table public.bookmarks               enable row level security;
alter table public.collections             enable row level security;
alter table public.collection_repositories enable row level security;
alter table public.search_history          enable row level security;
alter table public.recently_viewed         enable row level security;
alter table public.repository_cache        enable row level security;
alter table public.user_settings           enable row level security;
alter table public.api_rate_limits         enable row level security;

-- profiles
create policy "profiles: read own"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: update own"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- bookmarks
create policy "bookmarks: read own"
  on public.bookmarks for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "bookmarks: insert own"
  on public.bookmarks for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "bookmarks: update own"
  on public.bookmarks for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "bookmarks: delete own"
  on public.bookmarks for delete to authenticated
  using ((select auth.uid()) = user_id);

-- collections
create policy "collections: read own"
  on public.collections for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "collections: insert own"
  on public.collections for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "collections: update own"
  on public.collections for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "collections: delete own"
  on public.collections for delete to authenticated
  using ((select auth.uid()) = user_id);

-- collection_repositories (the composite FK also requires the collection to be the user's)
create policy "collection_repositories: read own"
  on public.collection_repositories for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "collection_repositories: insert own"
  on public.collection_repositories for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "collection_repositories: update own"
  on public.collection_repositories for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "collection_repositories: delete own"
  on public.collection_repositories for delete to authenticated
  using ((select auth.uid()) = user_id);

-- search_history
create policy "search_history: read own"
  on public.search_history for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "search_history: insert own"
  on public.search_history for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "search_history: delete own"
  on public.search_history for delete to authenticated
  using ((select auth.uid()) = user_id);

-- recently_viewed
create policy "recently_viewed: read own"
  on public.recently_viewed for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "recently_viewed: insert own"
  on public.recently_viewed for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "recently_viewed: update own"
  on public.recently_viewed for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "recently_viewed: delete own"
  on public.recently_viewed for delete to authenticated
  using ((select auth.uid()) = user_id);

-- user_settings
create policy "user_settings: read own"
  on public.user_settings for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_settings: update own"
  on public.user_settings for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- repository_cache, api_rate_limits: RLS on with no policies = no access for
-- anon or authenticated, even if a grant is added by mistake later.

-- ---------------------------------------------------------------------------
-- Sign-up trigger: create profile and settings rows
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_full_name text := left(nullif(btrim(coalesce(meta ->> 'full_name', meta ->> 'name', '')), ''), 100);
  v_avatar text := meta ->> 'avatar_url';
begin
  -- Never let odd metadata block a sign-up: drop values that would fail CHECKs.
  if v_avatar is not null and (v_avatar !~ '^https://' or char_length(v_avatar) > 2048) then
    v_avatar := null;
  end if;

  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, v_full_name, v_avatar)
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Rate limiting (called by the backend with the service role only)
-- ---------------------------------------------------------------------------

create or replace function public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window_start timestamptz;
  v_count integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'invalid rate limit arguments';
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );

  insert into public.api_rate_limits as r (key, window_start, count)
  values (p_key, v_window_start, 1)
  on conflict (key, window_start) do update set count = r.count + 1
  returning r.count into v_count;

  allowed := v_count <= p_limit;
  remaining := greatest(p_limit - v_count, 0);
  reset_at := v_window_start + make_interval(secs => p_window_seconds);
  return next;
end;
$$;

revoke execute on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- Dashboard views. security_invoker makes RLS apply as the calling user;
-- without it a view runs as its owner and would expose every user's rows.
-- ---------------------------------------------------------------------------

create view public.user_dashboard_stats
with (security_invoker = true)
as
select
  (select count(*) from public.search_history)          as total_searches,
  (select count(*) from public.bookmarks)               as saved_repositories,
  (select count(*) from public.collections)             as collections,
  (select count(*) from public.recently_viewed)         as viewed_repositories;

create view public.user_language_stats
with (security_invoker = true)
as
select primary_language as language, count(*) as repositories
from (
  select repository_full_name, primary_language from public.bookmarks
  union
  select repository_full_name, primary_language from public.recently_viewed
) as seen
where primary_language is not null
group by primary_language;

revoke all on public.user_dashboard_stats, public.user_language_stats from anon, authenticated;
grant select on public.user_dashboard_stats, public.user_language_stats to authenticated;
