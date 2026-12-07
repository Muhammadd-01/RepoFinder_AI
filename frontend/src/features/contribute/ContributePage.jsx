import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { HandHeart, Info, Search, Sprout } from "lucide-react";
import Segmented from "../../components/ui/Segmented";
import Pagination from "../../components/ui/Pagination";
import Skeleton from "../../components/ui/Skeleton";
import ErrorState from "../../components/ui/ErrorState";
import EmptyState from "../../components/ui/EmptyState";
import Button from "../../components/ui/Button";
import { formatNumber } from "../../lib/format";
import { LANGUAGES } from "../../lib/languages";
import IssueList from "./IssueList";
import { useIssues } from "./useIssues";

const KINDS = [
  { value: "good-first", label: "Good first issues", icon: Sprout },
  { value: "help-wanted", label: "Help wanted", icon: HandHeart },
  { value: "any", label: "Both" },
];
const SORTS = [
  { value: "updated", label: "Recently updated" },
  { value: "created", label: "Newest" },
  { value: "comments", label: "Fewest comments" },
];

export default function ContributePage() {
  const [params, setParams] = useSearchParams();
  const kind = KINDS.some((k) => k.value === params.get("kind")) ? params.get("kind") : "good-first";
  const sort = SORTS.some((s) => s.value === params.get("sort")) ? params.get("sort") : "updated";
  const language = params.get("language") ?? "";
  const q = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [text, setText] = useState(q);

  useEffect(() => {
    document.title = "Contribute · RepoFinder AI";
  }, []);

  const set = (patch) => {
    const next = { kind, sort, language, q, page: 1, ...patch };
    const p = new URLSearchParams();
    if (next.kind !== "good-first") p.set("kind", next.kind);
    if (next.sort !== "updated") p.set("sort", next.sort);
    if (next.language) p.set("language", next.language);
    if (next.q) p.set("q", next.q);
    if (next.page > 1) p.set("page", String(next.page));
    setParams(p);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const { data, isLoading, isError, error, refetch, isFetching } = useIssues({ kind, language, q, sort, page });

  return (
    <div>
      <section className="relative mx-auto mt-4 w-[calc(100%-2rem)] max-w-6xl overflow-hidden rounded-[2rem] border border-border bg-surface">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-success/10 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-5 py-10">
          <p className="flex items-center gap-2 text-sm font-medium text-success"><Sprout aria-hidden className="size-4" /> Contribute</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Find your first open-source contribution</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Open issues that maintainers marked as beginner-friendly or asked for help with. Only unassigned issues updated in the last 90 days are shown.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Segmented label="Issue type" value={kind} options={KINDS} onChange={(v) => set({ kind: v })} />
            <select aria-label="Language" value={language} onChange={(e) => set({ language: e.target.value })}
              className="h-8 rounded-md border border-border bg-surface-2 px-2 text-sm text-text">
              <option value="">Any language</option>
              {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <select aria-label="Sort" value={sort} onChange={(e) => set({ sort: e.target.value })}
              className="h-8 rounded-md border border-border bg-surface-2 px-2 text-sm text-text">
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <form role="search" className="flex min-w-60 flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); set({ q: text.trim() }); }}>
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={100} aria-label="Keywords"
                placeholder="Keywords, e.g. docs, parser, accessibility"
                className="h-8 min-w-0 flex-1 rounded-md border border-border bg-bg px-2.5 text-sm focus:border-accent focus:outline-none" />
              <Button type="submit" variant="secondary"><Search aria-hidden className="size-4" />Find</Button>
            </form>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-4 px-5 py-8">
        {data && (
          <p className="flex items-start gap-2 text-sm text-muted" aria-live="polite">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
            <span>
              <strong className="text-text">{formatNumber(data.total_count)}</strong> open issues match.{" "}
              <span className="font-mono text-xs">{data.query}</span>
              {isFetching && " · updating…"}
            </span>
          </p>
        )}
        {isLoading && <div className="space-y-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-28 w-full" />)}</div>}
        {isError && <ErrorState key={error.message} error={error} onRetry={refetch} />}
        {data && data.items.length === 0 && (
          <EmptyState icon={Sprout} title="No matching issues">Try another language, fewer keywords, or “Both” issue types.</EmptyState>
        )}
        {data && data.items.length > 0 && (
          <div key={`${kind}-${language}-${q}-${sort}-${page}`} className={isFetching ? "opacity-70 transition-opacity" : ""}>
            <IssueList items={data.items} />
          </div>
        )}
        {data && <Pagination page={page} totalPages={data.total_pages} onChange={(p) => set({ page: p })} />}
      </div>
    </div>
  );
}
