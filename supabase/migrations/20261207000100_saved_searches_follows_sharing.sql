-- RepoFinder AI: saved searches, followed repositories, and shareable collections.
--
-- * saved_searches: a query + filters a user wants to re-run; last_checked_at lets
--   the app show repositories created since the last check.
-- * followed_repositories: repositories a user follows for new releases;
--   last_seen_release marks which release they've already seen.
-- * collections.is_public + share_slug: an owner can publish a read-only link.
--   Public reads go through the backend (service role) filtered on
--   is_public = true, so no anonymous RLS policy is added.

-- ---------------------------------------------------------------------------
-- saved_searches
-- ---------------------------------------------------------------------------

create table public.saved_searches (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  name             text not null,
  query            text not null,
  filters          jsonb not null default '{}'::jsonb,
  last_checked_at  timestamptz not null default now(),
  created_at       timestamptz not null default now(),

  constraint saved_searches_name_length check (char_length(btrim(name)) between 1 and 100),
  constraint saved_searches_query_length check (char_length(query) between 1 and 512),
  constraint saved_searches_filters_object check (jsonb_typeof(filters) = 'object'),
  constraint saved_searches_filters_size check (pg_column_size(filters) <= 4096)
);

create unique index saved_searches_user_name_lower_key on public.saved_searches (user_id, lower(btrim(name)));
create index saved_searches_user_created_idx on public.saved_searches (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- followed_repositories
-- ---------------------------------------------------------------------------

create table public.followed_repositories (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references auth.users (id) on delete cascade,
  repository_full_name  text not null,
  repository_id         bigint,
  last_seen_release     text,
  followed_at           timestamptz not null default now(),

  constraint followed_repositories_full_name_format check (public.is_valid_repo_full_name(repository_full_name)),
  constraint followed_repositories_repository_id_positive check (repository_id is null or repository_id > 0),
  constraint followed_repositories_release_length check (last_seen_release is null or char_length(last_seen_release) <= 200)
);

create unique index followed_repositories_user_repo_key
  on public.followed_repositories (user_id, lower(repository_full_name));

-- ---------------------------------------------------------------------------
-- shareable collections
-- ---------------------------------------------------------------------------

alter table public.collections
  add column is_public boolean not null default false,
  add column share_slug text;

alter table public.collections
  add constraint collections_share_slug_format check (share_slug is null or share_slug ~ '^[a-z0-9]{12,32}$');

create unique index collections_share_slug_key on public.collections (share_slug) where share_slug is not null;

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------

alter table public.saved_searches        enable row level security;
alter table public.followed_repositories enable row level security;

revoke all on public.saved_searches, public.followed_repositories from anon;
grant select, insert, update, delete on public.saved_searches, public.followed_repositories to authenticated;
grant select, insert, update, delete on public.saved_searches, public.followed_repositories to service_role;

create policy "saved_searches: read own"
  on public.saved_searches for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "saved_searches: insert own"
  on public.saved_searches for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "saved_searches: update own"
  on public.saved_searches for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "saved_searches: delete own"
  on public.saved_searches for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "followed_repositories: read own"
  on public.followed_repositories for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "followed_repositories: insert own"
  on public.followed_repositories for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "followed_repositories: update own"
  on public.followed_repositories for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "followed_repositories: delete own"
  on public.followed_repositories for delete to authenticated
  using ((select auth.uid()) = user_id);
