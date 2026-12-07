import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, BellRing, Check, ExternalLink, Search, Sparkles, Tag, Trash2 } from "lucide-react";
import clsx from "clsx";
import { toast } from "sonner";
import { api } from "../../lib/apiClient";
import { useAuth } from "../auth/authContext";
import { useFollows } from "../repository/insightHooks";
import PageHeader from "../../components/ui/PageHeader";
import Button from "../../components/ui/Button";
import Skeleton from "../../components/ui/Skeleton";
import EmptyState from "../../components/ui/EmptyState";
import { formatCompact, formatDate, timeAgo } from "../../lib/format";
import { toastError } from "../../lib/errors";
import { confirm } from "../../lib/confirm";
import { writeSearch } from "../search/searchParams";

function FollowRow({ f, i }) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["follows"] });
  const seen = useMutation({
    onError: toastError,
    mutationFn: () => api(`/follows/${f.id}/seen`, { method: "POST", auth: true, body: { release: f.latest_release?.tag ?? null } }),
    onSuccess: refresh,
  });
  const unfollow = useMutation({
    onError: toastError,
    mutationFn: () => api(`/follows/${f.id}`, { method: "DELETE", auth: true }),
    onSuccess: () => {
      refresh();
      toast.success(`Unfollowed ${f.repository_full_name}`);
    },
  });
  const rel = f.latest_release;
  return (
    <li style={{ "--i": i }} className={clsx("card-hover flex flex-wrap items-center gap-3 rounded-lg border bg-bg p-4", f.has_new_release ? "border-success/50" : "border-border")}>
      <span className={clsx("flex size-9 items-center justify-center rounded-full", f.has_new_release ? "bg-success/15 text-success" : "bg-surface-2 text-muted")}>
        {f.has_new_release ? <BellRing aria-hidden className="size-4 animate-icon-swap" /> : <Bell aria-hidden className="size-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <Link to={`/repo/${f.repository_full_name}`} className="font-semibold text-accent hover:underline">{f.repository_full_name}</Link>
        <p className="text-sm text-muted">
          {rel ? (
            <>
              <Tag aria-hidden className="mr-1 inline size-3.5" />
              {rel.name} · {timeAgo(rel.published_at)}
              {f.has_new_release && <span className="ml-2 rounded-full bg-success px-2 py-0.5 text-[11px] font-semibold text-white">New</span>}
            </>
          ) : (
            "No releases published yet."
          )}
        </p>
      </div>
      <div className="flex gap-2">
        {rel?.url && (
          <Button as="a" href={rel.url} target="_blank" rel="noopener noreferrer" variant="secondary" size="sm">
            <ExternalLink aria-hidden className="size-3.5" /> Release notes
          </Button>
        )}
        {f.has_new_release && (
          <Button size="sm" onClick={() => seen.mutate()} loading={seen.isPending}><Check aria-hidden className="size-3.5" /> Mark seen</Button>
        )}
        <Button variant="ghost" size="sm" onClick={async () => { if (await confirm({ title: `Unfollow ${f.repository_full_name}?`, text: "You'll stop seeing its new releases.", confirmLabel: "Unfollow" })) unfollow.mutate(); }} loading={unfollow.isPending} aria-label={`Unfollow ${f.repository_full_name}`}>
          <BellOff aria-hidden className="size-3.5" />
        </Button>
      </div>
    </li>
  );
}

function SavedSearchRow({ s, i }) {
  const qc = useQueryClient();
  const fresh = useQuery({
    queryKey: ["saved-search-new", s.id, s.last_checked_at],
    queryFn: ({ signal }) => api(`/saved-searches/${s.id}/new`, { auth: true, signal }),
    staleTime: 10 * 60_000,
  });
  const seen = useMutation({
    onError: toastError,
    mutationFn: () => api(`/saved-searches/${s.id}/seen`, { method: "POST", auth: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["saved-searches"] }),
  });
  const remove = useMutation({
    onError: toastError,
    mutationFn: () => api(`/saved-searches/${s.id}`, { method: "DELETE", auth: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["saved-searches"] });
      toast.success("Saved search deleted");
    },
  });
  const count = fresh.data?.count ?? 0;
  const filterCount = Object.keys(s.filters ?? {}).length;
  return (
    <li style={{ "--i": i }} className="rounded-lg border border-border bg-bg">
      <div className="flex flex-wrap items-center gap-3 p-4">
        <Search aria-hidden className="size-4 text-muted" />
        <div className="min-w-0 flex-1">
          <Link to={`/search?${writeSearch({ q: s.query, filters: s.filters ?? {} })}`} className="font-semibold hover:text-accent">{s.name}</Link>
          <p className="text-xs text-muted">
            {filterCount > 0 && `${filterCount} filter${filterCount > 1 ? "s" : ""} · `}checked {formatDate(s.last_checked_at)}
          </p>
        </div>
        {fresh.isLoading ? (
          <Skeleton className="h-6 w-24 rounded-full" />
        ) : (
          <span className={clsx("rounded-full px-2.5 py-0.5 text-xs font-semibold", count ? "bg-accent text-on-accent" : "bg-surface-2 text-muted")}>
            {count ? `${formatCompact(count)} new` : "Nothing new"}
          </span>
        )}
        {count > 0 && <Button size="sm" variant="secondary" onClick={() => seen.mutate()} loading={seen.isPending}><Check aria-hidden className="size-3.5" />Mark checked</Button>}
        <Button variant="ghost" size="sm" onClick={async () => { if (await confirm({ title: `Delete “${s.name}”?`, text: "You'll stop seeing new matches for this search.", confirmLabel: "Delete" })) remove.mutate(); }} loading={remove.isPending} aria-label={`Delete saved search ${s.name}`}>
          <Trash2 aria-hidden className="size-3.5" />
        </Button>
      </div>
      {count > 0 && fresh.data.items.length > 0 && (
        <ul className="divide-y divide-border-muted border-t border-border-muted">
          {fresh.data.items.slice(0, 5).map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-4 py-2 text-sm transition-colors hover:bg-surface">
              <Sparkles aria-hidden className="size-3.5 text-accent" />
              <Link to={`/repo/${r.full_name}`} className="truncate font-medium hover:text-accent">{r.full_name}</Link>
              <span className="hidden truncate text-muted sm:inline">{r.description}</span>
              <span className="ml-auto shrink-0 text-xs text-muted">{timeAgo(r.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export default function FollowingPage() {
  const { user } = useAuth();
  const follows = useFollows(true);
  const saved = useQuery({
    queryKey: ["saved-searches", user?.id],
    queryFn: ({ signal }) => api("/saved-searches", { auth: true, signal }),
    enabled: Boolean(user),
  });
  useEffect(() => {
    document.title = "Following · RepoFinder AI";
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-5 py-10">
      <PageHeader title="Following" description="New releases from repositories you follow, and new matches for searches you saved." />

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <Bell aria-hidden className="size-4 text-muted" /> Releases
          {follows.data?.new_count > 0 && <span className="counter bg-success text-white">{follows.data.new_count} new</span>}
        </h2>
        {follows.isLoading && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-20" />)}
        {follows.data?.items.length === 0 && (
          <EmptyState icon={Bell} title="You're not following any repositories">
            Open a repository and choose <strong>Follow releases</strong>. Its new releases will show up here.
          </EmptyState>
        )}
        {follows.data?.items.length > 0 && (
          <ul className="stagger space-y-2">
            {follows.data.items.map((f, i) => <FollowRow key={f.id} f={f} i={i} />)}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-semibold"><Search aria-hidden className="size-4 text-muted" /> Saved searches</h2>
        {saved.isLoading && <Skeleton className="h-20" />}
        {saved.data?.items.length === 0 && (
          <EmptyState icon={Search} title="No saved searches yet">
            Run a search and press <strong>Save search</strong>. Repositories created after that will be listed here.
          </EmptyState>
        )}
        {saved.data?.items.length > 0 && (
          <ul className="stagger space-y-2">
            {saved.data.items.map((s, i) => <SavedSearchRow key={s.id} s={s} i={i} />)}
          </ul>
        )}
      </section>
    </div>
  );
}
