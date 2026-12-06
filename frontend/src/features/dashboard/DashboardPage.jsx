import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BellRing, Bookmark, Eye, FolderOpen, Search, Star } from "lucide-react";
import { useFollows } from "../repository/insightHooks";
import PageHeader from "../../components/ui/PageHeader";
import Skeleton from "../../components/ui/Skeleton";
import ErrorState from "../../components/ui/ErrorState";
import Button from "../../components/ui/Button";
import { api } from "../../lib/apiClient";
import { useAuth } from "../auth/authContext";
import { formatCompact, formatNumber, timeAgo } from "../../lib/format";
import { AXIS_TEXT, GRID, SERIES } from "../../lib/chartColors";
import { writeSearch } from "../search/searchParams";

function greeting(date = new Date()) {
  const h = date.getHours();
  return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** Followed repositories with a release you haven't seen yet. */
function NewReleases() {
  const { data } = useFollows(true);
  const fresh = (data?.items ?? []).filter((f) => f.has_new_release);
  if (!fresh.length) return null;
  return (
    <Link to="/following" className="card-hover flex animate-rise flex-wrap items-center gap-3 rounded-lg border border-success/40 bg-success/8 p-4">
      <span className="flex size-9 items-center justify-center rounded-full bg-success/15 text-success"><BellRing aria-hidden className="size-4" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{fresh.length} new release{fresh.length > 1 ? "s" : ""} from repositories you follow</p>
        <p className="truncate text-xs text-muted">{fresh.slice(0, 3).map((f) => `${f.repository_full_name} ${f.latest_release.name}`).join(" · ")}</p>
      </div>
      <span className="text-sm text-accent">Review →</span>
    </Link>
  );
}

function Tile({ icon: Icon, label, value, to }) {
  return (
    <Link to={to} className="card-hover rounded-lg border border-border bg-surface p-4">
      <p className="flex items-center gap-1.5 text-xs text-muted"><Icon aria-hidden className="size-3.5" />{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{formatNumber(value)}</p>
    </Link>
  );
}

function Panel({ title, children, action }) {
  return (
    <section className="rounded-md border border-border bg-surface p-5">
      <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-medium text-muted">{title}</h2>{action}</div>
      {children}
    </section>
  );
}

const Empty = ({ children }) => <p className="py-4 text-sm text-muted">{children}</p>;

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return <div className="rounded-md border border-border bg-surface-2 px-2.5 py-1.5 text-xs"><span className="text-text">{p.language}</span>: {p.repositories} {p.repositories === 1 ? "repository" : "repositories"}</div>;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dashboard", user?.id],
    queryFn: ({ signal }) => api("/dashboard", { auth: true, signal }),
  });

  if (isLoading) return <div className="mx-auto max-w-6xl space-y-4 px-5 py-8"><Skeleton className="h-8 w-48" /><div className="grid gap-3 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-md" />)}</div><Skeleton className="h-64 rounded-md" /></div>;
  if (isError) return <div className="mx-auto max-w-3xl px-5 py-8"><ErrorState key={error.message} error={error} onRetry={refetch} /></div>;

  const s = data.stats;
  const langs = data.languages.map((l) => ({ language: l.language, repositories: Number(l.repositories) }));
  return (
    <div className="mx-auto max-w-6xl space-y-5 px-5 py-8">
      <PageHeader
        title={`${greeting()}${user?.user_metadata?.full_name ? `, ${user.user_metadata.full_name.split(" ")[0]}` : ""}`}
        description="Your saved repositories, searches and what's changed since you were last here." actions={<Button as={Link} to="/search"><Search aria-hidden className="size-4" />Search</Button>} />
      <NewReleases />
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile icon={Search} label="Total searches" value={s.total_searches} to="/history" />
        <Tile icon={Bookmark} label="Saved repositories" value={s.saved_repositories} to="/bookmarks" />
        <Tile icon={FolderOpen} label="Collections" value={s.collections} to="/collections" />
        <Tile icon={Eye} label="Repositories viewed" value={s.viewed_repositories} to="/history" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Popular technologies (in saved and viewed repositories)">
          {langs.length === 0 ? <Empty>Save or open some repositories to see your languages here.</Empty> : (
            <>
              <div style={{ height: Math.max(120, langs.length * 32) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={langs} layout="vertical" margin={{ left: 0, right: 16, top: 0, bottom: 0 }} barCategoryGap={6}>
                    <CartesianGrid horizontal={false} stroke={GRID} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: AXIS_TEXT, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="language" width={96} tick={{ fill: AXIS_TEXT, fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
                    <Bar dataKey="repositories" fill={SERIES[0]} radius={[0, 4, 4, 0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <details className="mt-2 text-xs text-muted"><summary className="cursor-pointer">View as table</summary>
                <table className="mt-2 w-full"><tbody>{langs.map((l) => <tr key={l.language}><td>{l.language}</td><td className="text-right">{l.repositories}</td></tr>)}</tbody></table>
              </details>
            </>
          )}
        </Panel>

        <Panel title="Most popular repositories you've discovered">
          {data.popular_discovered.length === 0 ? <Empty>Nothing yet.</Empty> : (
            <ol className="space-y-2 text-sm">
              {data.popular_discovered.map((r, i) => (
                <li key={r.repository_full_name} className="flex items-center gap-3">
                  <span className="w-4 text-xs text-muted">{i + 1}</span>
                  <Link to={`/repo/${r.repository_full_name}`} className="min-w-0 flex-1 truncate hover:text-accent-2">{r.repository_full_name}</Link>
                  <span className="text-xs text-muted"><Star aria-hidden className="mr-0.5 inline size-3" />{formatCompact(r.stars)}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="Recently viewed" action={<Link to="/history" className="text-xs text-accent-2">All</Link>}>
          {data.recently_viewed.length === 0 ? <Empty>Repositories you open appear here.</Empty> : (
            <ul className="space-y-2 text-sm">{data.recently_viewed.map((v) => (
              <li key={v.id} className="flex gap-3"><Link to={`/repo/${v.repository_full_name}`} className="min-w-0 flex-1 truncate hover:text-accent-2">{v.repository_full_name}</Link><span className="text-xs text-muted">{timeAgo(v.viewed_at)}</span></li>
            ))}</ul>
          )}
        </Panel>

        <Panel title="Recent searches" action={<Link to="/history" className="text-xs text-accent-2">All</Link>}>
          {data.recent_searches.length === 0 ? <Empty>Your searches appear here.</Empty> : (
            <ul className="space-y-2 text-sm">{data.recent_searches.map((h) => (
              <li key={h.id} className="flex gap-3"><Link to={`/search?${writeSearch({ q: h.query, filters: h.filters ?? {} })}`} className="min-w-0 flex-1 truncate hover:text-accent-2">{h.query}</Link><span className="text-xs text-muted">{timeAgo(h.created_at)}</span></li>
            ))}</ul>
          )}
        </Panel>

        <Panel title="Favorite projects (latest saved)" action={<Link to="/bookmarks" className="text-xs text-accent-2">All</Link>}>
          {data.favorites.length === 0 ? <Empty>Save repositories to see them here.</Empty> : (
            <ul className="space-y-2 text-sm">{data.favorites.map((b) => (
              <li key={b.id} className="flex gap-3"><Link to={`/repo/${b.repository_full_name}`} className="min-w-0 flex-1 truncate hover:text-accent-2">{b.repository_full_name}</Link>{b.primary_language && <span className="text-xs text-muted">{b.primary_language}</span>}</li>
            ))}</ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
