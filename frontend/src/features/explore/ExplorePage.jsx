import { useEffect, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Activity, Dices, Flame, Info, Sparkles } from "lucide-react";
import Button from "../../components/ui/Button";
import { useResultKeys } from "../search/useResultKeys";
import { api } from "../../lib/apiClient";
import RepoCard from "../search/RepoCard";
import { useToggleBookmark } from "../bookmarks/useBookmarks";
import Segmented from "../../components/ui/Segmented";
import Pagination from "../../components/ui/Pagination";
import Skeleton from "../../components/ui/Skeleton";
import ErrorState from "../../components/ui/ErrorState";
import EmptyState from "../../components/ui/EmptyState";
import { formatNumber } from "../../lib/format";
import { LANGUAGES } from "../../lib/languages";

const PERIODS = [
  { value: "day", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "year", label: "This year" },
];
const KINDS = [
  { value: "new", label: "Rising new", icon: Sparkles },
  { value: "active", label: "Popular & active", icon: Activity },
];
const EXPLAIN = {
  new: "Most-starred repositories created in this period.",
  active: "Repositories with 1,000+ stars that received a push in this period.",
};

export default function ExplorePage() {
  const [params, setParams] = useSearchParams();
  const kind = params.get("kind") === "active" ? "active" : "new";
  const period = PERIODS.some((p) => p.value === params.get("period")) ? params.get("period") : "week";
  const language = params.get("language") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const bookmarks = useToggleBookmark();
  const navigate = useNavigate();
  useResultKeys();

  const set = (patch) => {
    const next = { kind, period, language, page: 1, ...patch };
    const p = new URLSearchParams();
    if (next.kind !== "new") p.set("kind", next.kind);
    if (next.period !== "week") p.set("period", next.period);
    if (next.language) p.set("language", next.language);
    if (next.page > 1) p.set("page", String(next.page));
    setParams(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    document.title = "Explore · RepoFinder AI";
  }, []);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["rising", kind, period, language, page],
    queryFn: ({ signal }) => api("/explore/rising", { signal, params: { kind, period, language: language || undefined, page, per_page: 20 } }),
    staleTime: 10 * 60_000,
    placeholderData: (prev) => prev,
  });

  // Topics that recur in this list: computed from the results, not a fixed list.
  const topics = useMemo(() => {
    const counts = new Map();
    for (const r of data?.items ?? []) for (const t of r.topics) counts.set(t, (counts.get(t) ?? 0) + 1);
    return [...counts].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 14);
  }, [data]);

  return (
    <div>
      <section className="relative mx-auto mt-4 w-[calc(100%-2rem)] max-w-6xl overflow-hidden rounded-[2rem] border border-border bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-10">
          <div className="flex items-center gap-2 text-sm font-medium text-warning">
            <Flame aria-hidden className="size-4" /> Explore
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">See what's rising on GitHub</h1>
          <p className="mt-2 max-w-2xl text-muted">
            New projects gaining stars fast, and established ones still moving. Refreshed every 30 minutes.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Segmented label="List" value={kind} options={KINDS} onChange={(v) => set({ kind: v })} />
            <Segmented label="Period" value={period} options={PERIODS} onChange={(v) => set({ period: v })} />
            <Button
              variant="secondary"
              className="group"
              disabled={!data?.items.length}
              title="Open a random repository from this list"
              onClick={() => {
                const items = data.items;
                navigate(`/repo/${items[Math.floor(Math.random() * items.length)].full_name}`);
              }}
            >
              <Dices aria-hidden className="size-4 transition-transform duration-500 group-hover:rotate-180" /> Surprise me
            </Button>
            <label className="flex items-center gap-2 text-sm text-muted">
              <span className="sr-only">Language</span>
              <select
                value={language}
                onChange={(e) => set({ language: e.target.value })}
                className="h-8 rounded-md border border-border bg-surface-2 px-2 text-sm text-text"
              >
                <option value="">Any language</option>
                {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </label>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-8 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0 space-y-4">
          {data && (
            <p className="flex items-start gap-2 text-sm text-muted" aria-live="polite">
              <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
              <span>
                {EXPLAIN[kind]} <strong className="text-text">{formatNumber(data.total_count)}</strong> match.{" "}
                <span className="font-mono text-xs">{data.query}</span>
                {isFetching && " · updating…"}
              </span>
            </p>
          )}
          {isLoading && (
            <div className="space-y-3">
              {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-40 w-full" />)}
            </div>
          )}
          {isError && <ErrorState key={error.message} error={error} onRetry={refetch} />}
          {data && data.items.length === 0 && (
            <EmptyState icon={Sparkles} title="Nothing here yet">Try a longer period or another language.</EmptyState>
          )}
          {data && data.items.length > 0 && (
            <ol className={`stagger space-y-3 ${isFetching ? "opacity-70" : ""}`}>
              {data.items.map((repo, i) => (
                <li key={repo.id} className="flex gap-3" style={{ "--i": i }}>
                  <span className="w-7 shrink-0 pt-5 text-right font-mono text-sm text-muted" aria-label={`Rank ${(page - 1) * 20 + i + 1}`}>
                    {(page - 1) * 20 + i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <RepoCard repo={repo} saved={bookmarks.isSaved(repo.full_name)} saving={bookmarks.pending === repo.full_name} onToggleSave={bookmarks.toggle} />
                  </div>
                </li>
              ))}
            </ol>
          )}
          {data && <Pagination page={page} totalPages={data.total_pages} onChange={(p) => set({ page: p })} />}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="box">
            <h2 className="box-header text-sm font-semibold">Topics in this list</h2>
            <div className="flex flex-wrap gap-1.5 p-4">
              {topics.length === 0 && <p className="text-sm text-muted">No shared topics yet.</p>}
              {topics.map(([t, n]) => (
                <Link key={t} to={`/search?q=${encodeURIComponent(t)}&topic=${encodeURIComponent(t)}`} className="topic-pill">
                  {t} <span className="ml-1 opacity-70">{n}</span>
                </Link>
              ))}
            </div>
          </div>
          <div className="box p-4 text-sm text-muted">
            <p className="font-semibold text-text">How this works</p>
            <p className="mt-1">
              GitHub has no public trending feed, so these lists use GitHub search with the exact query shown. Stars can be
              bought or gamed, so check activity before relying on a project.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
