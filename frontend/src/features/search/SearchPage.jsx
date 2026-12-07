import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BellPlus, Info, ListFilter, SearchX, Sparkles } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import clsx from "clsx";
import SearchBar from "./SearchBar";
import FilterPanel from "./FilterPanel";
import RepoCard from "./RepoCard";
import RecentlyViewed from "../repository/RecentlyViewed";
import { SORTS, readSearch, writeSearch } from "./searchParams";
import { useSearch } from "./useSearch";
import { useResultKeys } from "./useResultKeys";
import { useToggleBookmark } from "../bookmarks/useBookmarks";
import { useRecordSearch } from "../history/useRecordSearch";
import Pagination from "../../components/ui/Pagination";
import Skeleton from "../../components/ui/Skeleton";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import { formatNumber } from "../../lib/format";
import { useMe } from "../dashboard/useMe";
import { useAuth } from "../auth/authContext";
import { api } from "../../lib/apiClient";
import Segmented from "../../components/ui/Segmented";
import { toastError } from "../../lib/errors";
import Button from "../../components/ui/Button";

function ResultsSkeleton() {
  return (
    <div className="space-y-3" aria-busy aria-label="Loading results">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="space-y-3 rounded-md border border-border bg-surface p-5">
          <div className="flex gap-3"><Skeleton className="size-10 rounded-md" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-1/5" /></div></div>
          <Skeleton className="h-3 w-4/5" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export default function SearchPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const prefs = useMe().data?.settings;
  const parsed = readSearch(params);
  // A signed-in user's default sort applies when the URL doesn't choose one.
  const state = !params.get("sort") && prefs?.default_sort ? { ...parsed, sort: prefs.default_sort } : parsed;
  const grid = prefs?.preferred_view === "grid";
  const { q, page, sort, order, filters, match, category } = state;
  const { user } = useAuth();
  const qc = useQueryClient();
  const saveSearch = useMutation({
    mutationFn: () => api("/saved-searches", { method: "POST", auth: true, body: { name: q.slice(0, 100), query: q, filters } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["saved-searches"] });
      toast.success("Search saved. New matches will show on your Following page.");
    },
    onError: toastError,
  });
  const { data, isLoading, isFetching, isError, error, refetch } = useSearch(state);
  const bookmarks = useToggleBookmark();
  useRecordSearch(q, filters, page, data);
  useResultKeys();

  useEffect(() => {
    document.title = q ? `${q} · RepoFinder AI` : "Search · RepoFinder AI";
  }, [q]);

  const go = (next) => {
    navigate(`/search?${writeSearch({ ...state, ...next })}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-5 py-8">
      <SearchBar key={q} initialValue={q} onSearch={(query) => go({ q: query, page: 1, stage: undefined, category: "" })} size="md" />
      <FilterPanel key={JSON.stringify(filters)} filters={filters} onApply={(f) => go({ filters: f, page: 1, stage: undefined })} />

      {!q && (
        <>
          <EmptyState icon={SearchX} title="Search public GitHub repositories">Type any keyword or describe what you're looking for.</EmptyState>
          <RecentlyViewed />
        </>
      )}
      {q && isLoading && <ResultsSkeleton />}
      {q && isError && <ErrorState key={`${error.status}-${error.message}`} error={error} onRetry={refetch} />}

      {data && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <p className="text-base" aria-live="polite">
                <strong className="font-semibold">{formatNumber(data.total_count)}</strong>{" "}
                <span className="text-muted">
                  repositories{data.meta.relaxed && " (broadened search)"}
                  {isFetching && " · updating…"}
                </span>
              </p>
              {data.meta.keywords.length > 0 && (
                <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                  Matched on
                  {data.meta.keywords.map((k) => (
                    <span key={k} className="rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-text">{k}</span>
                  ))}
                  {data.meta.ignored_words.length > 0 && (
                    <span title="Common words like these don't help find a repository, so they're skipped.">
                      · skipped {data.meta.ignored_words.slice(0, 6).join(", ")}
                    </span>
                  )}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
            <Segmented
              size="sm"
              label="Which results"
              value={match}
              onChange={(v) => go({ match: v, page: 1, stage: undefined, category: "" })}
              options={[{ value: "best", label: "Best matches", icon: Sparkles }, { value: "all", label: "All results", icon: ListFilter }]}
            />
            {user && (
              <Button
                variant="secondary"
                size="sm"
                loading={saveSearch.isPending}
                onClick={() => saveSearch.mutate()}
                title="Save this search and see new matching repositories later"
              >
                <BellPlus aria-hidden className="size-3.5" /> Save search
              </Button>
            )}
            <label className="flex items-center gap-2 text-sm text-muted">
              Sort
              <select
                value={sort}
                onChange={(e) => go({ sort: e.target.value, page: 1, stage: undefined })}
                className="h-8 rounded-md border border-border bg-surface-2 px-2 text-sm text-text"
              >
                {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <select
                aria-label="Order"
                value={order}
                disabled={sort === "best-match"}
                onChange={(e) => go({ order: e.target.value, page: 1, stage: undefined })}
                className="h-8 rounded-md border border-border bg-surface-2 px-2 text-sm text-text disabled:opacity-50"
              >
                <option value="desc">High → low</option>
                <option value="asc">Low → high</option>
              </select>
            </label>
            </div>
          </div>

          {data.notices.length > 0 && (
            <ul className="space-y-1.5 rounded-md border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-text">
              {data.notices.map((n) => (
                <li key={n} className="flex gap-2"><Info aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />{n}</li>
              ))}
              <li className="pl-6 text-xs text-muted">GitHub searched for: <code className="font-mono">{data.meta.effective_query}</code></li>
            </ul>
          )}

          {data.related_topics.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">Narrow by topic:</span>
              {data.related_topics.map((t) => (
                <button key={t} type="button" onClick={() => go({ filters: { ...filters, topic: t }, page: 1, stage: undefined })}
                  className="topic-pill">
                  + {t}
                </button>
              ))}
            </div>
          )}

          {data.categories?.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter results by category">
              {[{ name: "", count: data.items.length }, ...data.categories].map((c) => {
                const active = category === c.name;
                return (
                  <button
                    key={c.name || "all"}
                    type="button"
                    aria-pressed={active}
                    onClick={() => go({ category: c.name })}
                    className={clsx(
                      "press inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      active ? "border-accent bg-accent text-on-accent" : "border-border text-muted hover:border-accent/60 hover:text-text"
                    )}
                  >
                    {c.name || "All categories"}
                    <span className={clsx("rounded-full px-1.5 text-[10px]", active ? "bg-black/15" : "bg-surface-2")}>{c.count}</span>
                  </button>
                );
              })}
            </div>
          )}

          {data.items.length === 0 ? (
            <EmptyState icon={SearchX} title="No repositories found">
              Try fewer or different words, or remove filters. GitHub searches names, descriptions, topics and READMEs, not every line of code.
            </EmptyState>
          ) : (
            <div key={`${q}-${page}-${match}-${category}`} className={`stagger ${grid ? "grid gap-3 md:grid-cols-2" : "space-y-3"} ${isFetching ? "opacity-70 transition-opacity" : ""}`}>
              {data.items.filter((r) => !category || r.category === category).map((repo, i) => (
                <RepoCard
                  key={repo.id}
                  style={{ "--i": i }}
                  repo={repo}
                  saved={bookmarks.isSaved(repo.full_name)}
                  saving={bookmarks.pending === repo.full_name}
                  onToggleSave={bookmarks.toggle}
                />
              ))}
            </div>
          )}

          <Pagination page={page} totalPages={data.total_pages} onChange={(p) => go({ page: p, stage: data.meta.stage })} />
        </>
      )}
    </div>
  );
}
