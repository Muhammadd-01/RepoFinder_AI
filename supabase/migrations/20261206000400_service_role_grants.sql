-- RepoFinder AI: explicit grants for the backend's service role.
--
-- Newer Supabase projects do not grant table privileges to service_role
-- automatically, so the backend's secret key got "permission denied" on every
-- table. service_role bypasses RLS but still needs table grants.
--
-- The backend uses service_role for repository_cache and api_rate_limits, and
-- for admin-only maintenance on user tables. User requests go through the
-- user's own JWT (authenticated role + RLS), not this role.

grant select, insert, update, delete on table
  public.profiles,
  public.bookmarks,
  public.collections,
  public.collection_repositories,
  public.search_history,
  public.recently_viewed,
  public.repository_cache,
  public.user_settings,
  public.api_rate_limits
to service_role;

grant select on public.user_dashboard_stats, public.user_language_stats to service_role;
