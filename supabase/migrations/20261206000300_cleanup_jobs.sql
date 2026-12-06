-- RepoFinder AI: scheduled cleanup inside the database (no Vercel worker needed).
-- pg_cron is available on hosted Supabase projects.

create extension if not exists pg_cron;

create or replace function public.cleanup_expired_data()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.repository_cache where expires_at < now() - interval '1 day';
  delete from public.api_rate_limits where window_start < now() - interval '1 hour';
$$;

revoke execute on function public.cleanup_expired_data() from public, anon, authenticated;

-- cron.schedule with an existing job name replaces that job, so this is safe to re-run.
select cron.schedule(
  'repofinder-cleanup-expired-data',
  '17 * * * *',
  $$ select public.cleanup_expired_data(); $$
);
