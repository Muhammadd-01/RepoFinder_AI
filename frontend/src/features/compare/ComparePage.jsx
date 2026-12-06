import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { GitCompare, X } from "lucide-react";
import Button from "../../components/ui/Button";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import Skeleton from "../../components/ui/Skeleton";
import { api } from "../../lib/apiClient";
import { clearCompare, setCompare, useCompareList } from "./compareStore";
import { formatCompact, formatDate, formatNumber, timeAgo } from "../../lib/format";
import { AXIS_TEXT, GRID, SERIES } from "../../lib/chartColors";

function ageYears(created) {
  return created ? Math.max(0, (Date.now() - new Date(created).getTime()) / (365.25 * 24 * 3600 * 1000)) : null;
}

function MetricChart({ title, data, dataKey, format = formatCompact }) {
  return (
    <figure className="rounded-md border border-border bg-surface p-4">
      <figcaption className="mb-2 text-sm font-medium text-muted">{title}</figcaption>
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%">
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="short" tick={{ fill: AXIS_TEXT, fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
            <YAxis tickFormatter={format} tick={{ fill: AXIS_TEXT, fontSize: 11 }} axisLine={false} tickLine={false} width={44} />
            <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} content={({ active, payload }) => active && payload?.length ? (
              <div className="rounded-md border border-border bg-surface-2 px-2.5 py-1.5 text-xs">{payload[0].payload.name}: {formatNumber(payload[0].value)}</div>) : null} />
            <Bar dataKey={dataKey} radius={[4, 4, 0, 0]} maxBarSize={48}>
              {data.map((d) => <Cell key={d.name} fill={d.color} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

export default function ComparePage() {
  const [params, setParams] = useSearchParams();
  const stored = useCompareList();
  const fromUrl = (params.get("repos") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3);
  const repos = fromUrl.length ? fromUrl : stored;

  useEffect(() => {
    if (fromUrl.length && fromUrl.join() !== stored.join()) setCompare(fromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["compare", repos],
    queryFn: ({ signal }) => api("/comparison", { signal, params: { repos: repos.join(",") } }),
    enabled: repos.length > 0,
    staleTime: 5 * 60_000,
  });

  const remove = (name) => {
    const next = repos.filter((r) => r !== name);
    setCompare(next);
    setParams(next.length ? { repos: next.join(",") } : {});
  };

  if (!repos.length) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-8">
        <PageHeader title="Compare repositories" />
        <div className="mt-5"><EmptyState icon={GitCompare} title="Nothing to compare yet" action={<Button as={Link} to="/search">Find repositories</Button>}>Use Compare on up to three repositories, then come back here.</EmptyState></div>
      </div>
    );
  }

  const items = data?.items ?? [];
  const chartData = items.map((it, i) => ({
    name: it.repository.full_name, short: it.repository.name, color: SERIES[i],
    stars: it.repository.stars, forks: it.repository.forks, issues: it.repository.open_issues,
    commits: it.commits_last_90_days,
  }));
  const rows = [
    ["Owner", (it) => `@${it.repository.owner.login}`],
    ["Stars", (it) => formatNumber(it.repository.stars)],
    ["Forks", (it) => formatNumber(it.repository.forks)],
    ["Open issues", (it) => formatNumber(it.repository.open_issues)],
    ["Primary language", (it) => it.repository.language ?? "—"],
    ["Languages", (it) => it.languages.slice(0, 3).map((l) => `${l.name} ${l.percent}%`).join(", ") || "—"],
    ["License", (it) => it.license && it.license !== "NOASSERTION" ? it.license : "None / unknown"],
    ["Contributors", (it) => it.contributors == null ? "Not available" : formatNumber(it.contributors)],
    ["Last commit", (it) => it.last_commit_at ? timeAgo(it.last_commit_at) : "—"],
    ["Commits (90 days)", (it) => it.commits_last_90_days_capped ? "100+" : formatNumber(it.commits_last_90_days)],
    ["Latest release", (it) => it.latest_release ? `${it.latest_release.name ?? "release"} (${timeAgo(it.latest_release.published_at)})` : "None"],
    ["Last updated", (it) => timeAgo(it.repository.updated_at)],
    ["Created", (it) => formatDate(it.repository.created_at)],
    ["Age", (it) => { const y = ageYears(it.repository.created_at); return y == null ? "—" : y < 1 ? `${Math.round(y * 12)} months` : `${y.toFixed(1)} years`; }],
    ["Archived", (it) => it.repository.archived ? "Yes (read-only)" : "No"],
    ["Fork", (it) => it.repository.fork ? "Yes" : "No"],
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-5 py-8">
      <PageHeader title="Compare repositories" description="Side-by-side data from GitHub. Up to three repositories."
        actions={<Button variant="ghost" size="sm" onClick={() => { clearCompare(); setParams({}); }}>Clear all</Button>} />
      <ul className="flex flex-wrap gap-2" aria-label="Repositories being compared">
        {repos.map((r, i) => (
          <li key={r} className="flex items-center gap-2 rounded-full border border-border bg-surface py-1 pl-3 pr-1 text-sm">
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: SERIES[i] }} />{r}
            <button type="button" aria-label={`Remove ${r} from comparison`} onClick={() => remove(r)} className="rounded-full p-1 text-muted hover:text-text"><X aria-hidden className="size-3.5" /></button>
          </li>
        ))}
      </ul>
      {isLoading && <div className="grid gap-3 md:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-48 rounded-md" />)}</div>}
      {isError && <ErrorState key={error.message} error={error} onRetry={refetch} />}
      {items.length > 0 && (
        <>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <MetricChart title="Stars" data={chartData} dataKey="stars" />
            <MetricChart title="Forks" data={chartData} dataKey="forks" />
            <MetricChart title="Open issues" data={chartData} dataKey="issues" />
            <MetricChart title="Commits, last 90 days (max 100)" data={chartData} dataKey="commits" />
          </div>
          <div className="overflow-x-auto rounded-md border border-border bg-surface">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th scope="col" className="px-4 py-3 font-medium text-muted">Metric</th>
                  {items.map((it, i) => (
                    <th key={it.repository.full_name} scope="col" className="px-4 py-3 font-medium">
                      <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-full" style={{ background: SERIES[i] }} />
                      <Link to={`/repo/${it.repository.full_name}`} className="hover:text-accent-2">{it.repository.full_name}</Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, fn]) => (
                  <tr key={label} className="border-b border-border last:border-0">
                    <th scope="row" className="px-4 py-2.5 text-left font-normal text-muted">{label}</th>
                    {items.map((it) => <td key={it.repository.full_name} className="px-4 py-2.5">{fn(it)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">Activity numbers are signals, not a verdict on whether a project is maintained. Contributor counts come from GitHub and may be unavailable for very large repositories.</p>
        </>
      )}
    </div>
  );
}
