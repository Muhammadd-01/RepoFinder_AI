-- RepoFinder AI: core schema.
-- Tables, constraints and indexes. Security (RLS, grants) lives in the next migration.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- "owner/repo" as GitHub allows it. Used by CHECK constraints below.
create or replace function public.is_valid_repo_full_name(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value ~ '^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})/[A-Za-z0-9._-]{1,100}$'
     and split_part(value, '/', 2) not in ('.', '..');
$$;

-- ---------------------------------------------------------------------------
-- profiles: one row per auth user, created by trigger on sign-up
-- ---------------------------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text,
  full_name   text,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint profiles_username_format
    check (username is null or username ~ '^[A-Za-z0-9_-]{3,39}$'),
  constraint profiles_full_name_length
    check (full_name is null or char_length(full_name) <= 100),
  constraint profiles_avatar_url_https
    check (avatar_url is null or (avatar_url ~ '^https://' and char_length(avatar_url) <= 2048))
);

create unique index profiles_username_lower_key on public.profiles (lower(username));

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- bookmarks
-- ---------------------------------------------------------------------------

create table public.bookmarks (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references auth.users (id) on delete cascade,
  repository_id         bigint not null,
  repository_full_name  text not null,
  repository_url        text not null,
  repository_name       text not null,
  owner_login           text not null,
  description           text,
  primary_language      text,
  stars                 integer not null default 0,
  personal_note         text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint bookmarks_user_repo_full_name_key unique (user_id, repository_full_name),
  constraint bookmarks_user_repo_id_key unique (user_id, repository_id),
  constraint bookmarks_repository_id_positive check (repository_id > 0),
  constraint bookmarks_full_name_format check (public.is_valid_repo_full_name(repository_full_name)),
  constraint bookmarks_url_github check (repository_url ~ '^https://github\.com/'),
  constraint bookmarks_name_length check (char_length(repository_name) between 1 and 100),
  constraint bookmarks_owner_length check (char_length(owner_login) between 1 and 39),
  constraint bookmarks_description_length check (description is null or char_length(description) <= 2000),
  constraint bookmarks_language_length check (primary_language is null or char_length(primary_language) <= 100),
  constraint bookmarks_stars_non_negative check (stars >= 0),
  constraint bookmarks_note_length check (personal_note is null or char_length(personal_note) <= 5000)
);

create index bookmarks_user_created_idx on public.bookmarks (user_id, created_at desc);

create trigger bookmarks_set_updated_at
  before update on public.bookmarks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- collections
-- ---------------------------------------------------------------------------

create table public.collections (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  name         text not null,
  description  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  -- Target of the composite foreign key on collection_repositories.
  constraint collections_id_user_key unique (id, user_id),
  constraint collections_name_length check (char_length(btrim(name)) between 1 and 100),
  constraint collections_description_length check (description is null or char_length(description) <= 1000)
);

create unique index collections_user_name_lower_key on public.collections (user_id, lower(btrim(name)));

create trigger collections_set_updated_at
  before update on public.collections
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- collection_repositories
-- ---------------------------------------------------------------------------

create table public.collection_repositories (
  id                    uuid primary key default gen_random_uuid(),
  collection_id         uuid not null,
  user_id               uuid not null references auth.users (id) on delete cascade,
  repository_id         bigint,
  repository_full_name  text not null,
  repository_url        text not null,
  -- Snapshots so a collection can be listed without calling GitHub per item.
  description           text,
  primary_language      text,
  stars                 integer,
  added_at              timestamptz not null default now(),

  -- The collection must belong to the same user as the row. Without this,
  -- a user could add rows to someone else's collection.
  constraint collection_repositories_collection_owner_fkey
    foreign key (collection_id, user_id)
    references public.collections (id, user_id) on delete cascade,
  constraint collection_repositories_collection_repo_key unique (collection_id, repository_full_name),
  constraint collection_repositories_full_name_format check (public.is_valid_repo_full_name(repository_full_name)),
  constraint collection_repositories_url_github check (repository_url ~ '^https://github\.com/'),
  constraint collection_repositories_repository_id_positive check (repository_id is null or repository_id > 0),
  constraint collection_repositories_description_length check (description is null or char_length(description) <= 2000),
  constraint collection_repositories_language_length check (primary_language is null or char_length(primary_language) <= 100),
  constraint collection_repositories_stars_non_negative check (stars is null or stars >= 0)
);

create index collection_repositories_user_idx on public.collection_repositories (user_id);
create index collection_repositories_collection_added_idx
  on public.collection_repositories (collection_id, added_at desc);

-- ---------------------------------------------------------------------------
-- search_history (signed-in users only; guest history stays in the browser)
-- ---------------------------------------------------------------------------

create table public.search_history (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  query         text not null,
  filters       jsonb not null default '{}'::jsonb,
  result_count  integer,
  created_at    timestamptz not null default now(),

  constraint search_history_query_length check (char_length(btrim(query)) between 1 and 512),
  constraint search_history_filters_object check (jsonb_typeof(filters) = 'object'),
  constraint search_history_filters_size check (pg_column_size(filters) <= 4096),
  constraint search_history_result_count_non_negative check (result_count is null or result_count >= 0)
);

create index search_history_user_created_idx on public.search_history (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- recently_viewed (one row per user and repository, upserted on each view)
-- ---------------------------------------------------------------------------

create table public.recently_viewed (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references auth.users (id) on delete cascade,
  repository_id         bigint,
  repository_full_name  text not null,
  repository_url        text not null,
  primary_language      text,
  stars                 integer,
  viewed_at             timestamptz not null default now(),

  constraint recently_viewed_user_repo_key unique (user_id, repository_full_name),
  constraint recently_viewed_full_name_format check (public.is_valid_repo_full_name(repository_full_name)),
  constraint recently_viewed_url_github check (repository_url ~ '^https://github\.com/'),
  constraint recently_viewed_repository_id_positive check (repository_id is null or repository_id > 0),
  constraint recently_viewed_language_length check (primary_language is null or char_length(primary_language) <= 100),
  constraint recently_viewed_stars_non_negative check (stars is null or stars >= 0)
);

create index recently_viewed_user_viewed_idx on public.recently_viewed (user_id, viewed_at desc);

-- ---------------------------------------------------------------------------
-- repository_cache (public GitHub data; written only by the backend)
-- ---------------------------------------------------------------------------

create table public.repository_cache (
  id                    uuid primary key default gen_random_uuid(),
  github_repository_id  bigint not null,
  full_name             text not null,
  repository_data       jsonb not null,
  readme_content        text,
  language_data         jsonb,
  etags                 jsonb not null default '{}'::jsonb,
  analysis              jsonb,
  analysis_version      integer,
  cached_at             timestamptz not null default now(),
  expires_at            timestamptz not null,

  constraint repository_cache_github_id_key unique (github_repository_id),
  constraint repository_cache_github_id_positive check (github_repository_id > 0),
  constraint repository_cache_full_name_format check (public.is_valid_repo_full_name(full_name)),
  constraint repository_cache_data_object check (jsonb_typeof(repository_data) = 'object'),
  constraint repository_cache_etags_object check (jsonb_typeof(etags) = 'object'),
  constraint repository_cache_readme_size check (readme_content is null or octet_length(readme_content) <= 300000),
  constraint repository_cache_expiry_after_cached check (expires_at > cached_at)
);

create unique index repository_cache_full_name_lower_key on public.repository_cache (lower(full_name));
create index repository_cache_expires_idx on public.repository_cache (expires_at);

-- ---------------------------------------------------------------------------
-- user_settings (one row per user, created by trigger on sign-up)
-- ---------------------------------------------------------------------------

create table public.user_settings (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  theme           text not null default 'dark',
  preferred_view  text not null default 'grid',
  default_sort    text not null default 'best-match',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint user_settings_user_key unique (user_id),
  constraint user_settings_theme_check check (theme in ('dark', 'light', 'system')),
  constraint user_settings_view_check check (preferred_view in ('grid', 'list')),
  constraint user_settings_sort_check
    check (default_sort in ('best-match', 'stars', 'forks', 'updated', 'help-wanted-issues'))
);

create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- api_rate_limits (fixed-window counters; changed only via check_rate_limit)
-- ---------------------------------------------------------------------------

create table public.api_rate_limits (
  key           text not null,
  window_start  timestamptz not null,
  count         integer not null default 0,

  primary key (key, window_start),
  constraint api_rate_limits_key_length check (char_length(key) between 1 and 200),
  constraint api_rate_limits_count_non_negative check (count >= 0)
);

create index api_rate_limits_window_idx on public.api_rate_limits (window_start);
