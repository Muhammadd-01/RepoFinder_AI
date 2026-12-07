import { languageColor } from "../../lib/languageColors";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Archive, Bookmark, BookmarkCheck, Building2, Check, CircleDot, ExternalLink, Eye, FileCode2, FolderTree,
  GitBranch, GitCommit, GitCompare, GitFork, Info, MapPin, Package, Scale, Share2, Star, Terminal, Users, Wrench,
} from "lucide-react";
import clsx from "clsx";
import { toast } from "sonner";
import Button from "../../components/ui/Button";
import Skeleton from "../../components/ui/Skeleton";
import ErrorState from "../../components/ui/ErrorState";
import CloneMenu from "./CloneMenu";
import GuestBanner from "../../components/ui/GuestBanner";
import Readme from "./Readme";
import AddToCollection from "../collections/AddToCollection";
import { useRepoActivity, useRepoOverview, useRepoStructure } from "./useRepository";
import { AskTab, DependenciesTab, FollowButton, HealthBadge, HealthTab, SimilarTab } from "./InsightTabs";
import { useToggleBookmark } from "../bookmarks/useBookmarks";
import { MAX_COMPARE, toggleCompare, useCompareList } from "../compare/compareStore";
import { useAuth } from "../auth/authContext";
import { api } from "../../lib/apiClient";
import { formatCompact, formatDate, formatNumber, timeAgo } from "../../lib/format";
import { useIndicator } from "../../lib/useIndicator";
import { addRecentRepo } from "./recentRepos";
import IssueList from "../contribute/IssueList";
import { friendlyError } from "../../lib/errors";
import { safeUrl } from "../../lib/safeUrl";
import { useIssues } from "../contribute/useIssues";

const NOT_STATED = <span className="italic text-muted">Not stated in the README.</span>;

/** Open beginner-friendly and help-wanted issues in this repository. */
function ContributeTab({ full }) {
  const { data, isLoading, isError, error, refetch } = useIssues({ kind: "any", repo: full });
  if (isLoading) return <div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>;
  if (isError) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Unassigned open issues labelled <span className="font-mono text-text">good first issue</span> or <span className="font-mono text-text">help wanted</span>, updated in the last 90 days.
      </p>
      {data.items.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
          No open issues with those labels right now. The maintainers may use different labels; check the Issues tab on GitHub, or{" "}
          <Link to="/contribute" className="link">browse issues across GitHub</Link>.
        </p>
      ) : (
        <IssueList items={data.items} showRepo={false} />
      )}
    </div>
  );
}

/** Native share sheet where available, otherwise copies the page link. */
function ShareButton({ repo }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href.split("#")[0];
    const text = repo.description ? `${repo.full_name}: ${repo.description}` : repo.full_name;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: repo.full_name, text, url });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy the link. Copy it from the address bar.");
    }
  }
  return (
    <Button variant="secondary" onClick={share} aria-label="Share this repository">
      {copied ? <Check aria-hidden key="ok" className="size-4 animate-icon-swap text-success" /> : <Share2 aria-hidden key="share" className="size-4" />}
      {copied ? "Copied" : "Share"}
    </Button>
  );
}

/** Tabs with a highlight that slides to the active one. */
function TabBar({ tab, onChange }) {
  const [box, bar] = useIndicator(tab);
  return (
    <div ref={box} role="tablist" aria-label="Repository sections" className="relative flex gap-1 overflow-x-auto border-b border-border">
      <span
        ref={bar}
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 rounded-t-md bg-accent/8 transition-[transform,width] duration-300 ease-[var(--ease-out-soft)] after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-nav-active"
      />
      {TABS.map(([id, label]) => (
        <button key={id} role="tab" type="button" aria-selected={tab === id} data-active={tab === id} onClick={() => onChange(id)}
          className={clsx("relative shrink-0 rounded-t-md px-3 py-2 text-sm transition-colors duration-200", tab === id ? "font-semibold text-text" : "text-muted hover:bg-surface-2/60 hover:text-text")}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Card({ title, icon: Icon, children, className }) {
  return (
    <section className={clsx("rounded-md border border-border bg-surface p-5", className)}>
      <h2 className="mb-3 flex items-center gap-2 text-sm font-medium text-muted">
        {Icon && <Icon aria-hidden className="size-4" />} {title}
      </h2>
      {children}
    </section>
  );
}
const Source = ({ children }) => <span className="ml-1 text-xs text-muted">({children})</span>;

const TABS = [
  ["overview", "Overview"], ["health", "Health"], ["ask", "Ask the README"], ["tech", "Technology"],
  ["install", "Installation"], ["deps", "Dependencies"], ["structure", "Structure"], ["activity", "Activity"],
  ["similar", "Similar"], ["contribute", "Contribute"], ["readme", "README"],
];

function useRecordView(repo) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: (r) => api("/views", { method: "POST", auth: true, body: {
      repository_full_name: r.full_name, repository_url: r.html_url, repository_id: r.id,
      primary_language: r.language, stars: r.stars } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dashboard"] }),
  });
  useEffect(() => {
    if (!repo) return;
    addRecentRepo(repo);
    if (user) mutate(repo);
  }, [user, repo, mutate]);
}

export default function RepositoryPage() {
  const { owner, name } = useParams();
  const full = `${owner}/${name}`;
  const [tab, setTab] = useState("overview");
  const overview = useRepoOverview(full);
  const structure = useRepoStructure(full, ["tech", "install", "structure", "overview"].includes(tab));
  const activity = useRepoActivity(full, ["activity", "overview"].includes(tab));
  const bookmarks = useToggleBookmark();
  const compare = useCompareList();
  const { user } = useAuth();
  const repo = overview.data?.repository;
  useRecordView(repo);

  useEffect(() => {
    document.title = `${full} · RepoFinder AI`;
  }, [full]);

  if (overview.isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-5 py-8" aria-busy>
        <div className="flex gap-4"><Skeleton className="size-16 rounded-md" /><div className="flex-1 space-y-2"><Skeleton className="h-6 w-1/3" /><Skeleton className="h-4 w-1/2" /></div></div>
        <Skeleton className="h-40 rounded-md" /><Skeleton className="h-64 rounded-md" />
      </div>
    );
  }
  if (overview.isError) {
    return <div className="mx-auto max-w-3xl px-5 py-10"><ErrorState key={overview.error.message} error={overview.error} onRetry={overview.refetch} /></div>;
  }

  const d = overview.data;
  const ex = d.explanation;
  const inCompare = compare.includes(repo.full_name);
  const saved = bookmarks.isSaved(repo.full_name);

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-5 py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <img src={`${repo.owner.avatar_url}&s=128`} alt="" className="size-16 rounded-md bg-surface-2" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight break-words">
            <a href={repo.owner.html_url} target="_blank" rel="noopener noreferrer" className="text-muted hover:text-text">{repo.owner.login}</a>
            <span className="text-muted"> / </span>{repo.name}
          </h1>
          <p className="text-muted">{repo.description ?? "No description provided."}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            <span><Star aria-hidden className="mr-1 inline size-4" />{formatNumber(repo.stars)} stars</span>
            <span><GitFork aria-hidden className="mr-1 inline size-4" />{formatNumber(repo.forks)} forks</span>
            <span><CircleDot aria-hidden className="mr-1 inline size-4" />{formatNumber(repo.open_issues)} open issues</span>
            {d.watchers != null && <span><Eye aria-hidden className="mr-1 inline size-4" />{formatNumber(d.watchers)} watching</span>}
            {repo.license?.spdx_id && <span><Scale aria-hidden className="mr-1 inline size-4" />{repo.license.spdx_id}</span>}
            {repo.archived && <span className="text-warning"><Archive aria-hidden className="mr-1 inline size-4" />Archived (read-only)</span>}
          </div>
          {repo.topics.length > 0 && (
            <ul className="flex flex-wrap gap-1.5 pt-1">
              {repo.topics.map((t) => <li key={t}><Link to={`/search?q=${encodeURIComponent(t)}`} className="topic-pill">{t}</Link></li>)}
            </ul>
          )}
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <Button as="a" href={repo.html_url} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden className="size-4" /> Open on GitHub</Button>
        {user && (
          <>
            <Button variant="secondary" onClick={() => bookmarks.toggle(repo)} loading={bookmarks.pending === repo.full_name} aria-pressed={saved}>
              {saved ? <BookmarkCheck aria-hidden className="size-4 text-accent-2" /> : <Bookmark aria-hidden className="size-4" />}{saved ? "Saved" : "Save"}
            </Button>
            <AddToCollection repo={repo} />
            <FollowButton repo={repo} />
          </>
        )}
        <Button variant="secondary" aria-pressed={inCompare} onClick={() => {
          const r = toggleCompare(repo.full_name);
          if (r === "full") toast.error(`You can compare up to ${MAX_COMPARE} repositories.`);
          else toast.success(r === "added" ? "Added to comparison" : "Removed from comparison");
        }}>
          <GitCompare aria-hidden className="size-4" />{inCompare ? "In comparison" : "Compare"}
        </Button>
        <ShareButton repo={repo} />
        {compare.length > 0 && <Button as={Link} to={`/compare?repos=${compare.join(",")}`} variant="ghost">View comparison ({compare.length})</Button>}
        {user && <div className="sm:ml-auto"><CloneMenu fullName={repo.full_name} defaultBranch={repo.default_branch} size="md" /></div>}
      </div>
      {!user && <GuestBanner next={`/repo/${repo.full_name}`} />}

      <TabBar tab={tab} onChange={setTab} />

      <div key={tab} role="tabpanel" className="animate-page-in">
      {tab === "overview" && (
        <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-5">
            <Card title="What is this repository?" icon={Info}>
              {ex.ai_summary && <p className="mb-3 text-sm">{ex.ai_summary} <Source>optional AI summary from the facts below</Source></p>}
              <p className="text-sm">{ex.summary}</p>
              {ex.overview && <p className="mt-3 text-sm text-text/85">{ex.overview} <Source>README introduction</Source></p>}
              {!d.readme.analysis.has_readme && <p className="mt-3 text-sm italic text-muted">This repository has no README.</p>}
            </Card>
            <Card title="Purpose" icon={Wrench}>
              <dl className="space-y-3 text-sm">
                <div><dt className="text-muted">Problem it addresses</dt><dd>{ex.problem ?? NOT_STATED}</dd></div>
                <div><dt className="text-muted">Who it's for</dt><dd>{ex.audience ? <>{ex.audience.text}<Source>{ex.audience.source}</Source></> : NOT_STATED}</dd></div>
                <div><dt className="text-muted">Why it was built</dt><dd>{ex.motivation ? <>{ex.motivation.text}<Source>{ex.motivation.source}</Source></> : NOT_STATED}</dd></div>
                <div>
                  <dt className="text-muted">Main functionality</dt>
                  <dd>{ex.features.length ? (
                    <ul className="mt-1 list-disc space-y-1 pl-5">{ex.features.map((f) => <li key={f.text}>{f.text}</li>)}</ul>
                  ) : NOT_STATED}</dd>
                </div>
              </dl>
              {ex.features[0] && <p className="mt-2 text-xs text-muted">Features from {ex.features[0].source}</p>}
            </Card>
            <Card title="Maintenance signals" icon={GitCommit}>
              {activity.isLoading && <Skeleton className="h-16" />}
              {activity.data && <ActivitySummary a={activity.data} />}
              {activity.isError && <p className="text-sm text-muted">{friendlyError(activity.error)}</p>}
            </Card>
          </div>
          <aside className="space-y-5">
            <HealthBadge full={full} onOpen={() => setTab("health")} />
            <CreatorCard d={d} />
            <Card title="Languages" icon={FileCode2}><LanguageBar languages={d.languages} /></Card>
            <Card title="Details" icon={Package}>
              <dl className="grid grid-cols-[7rem_1fr] gap-y-1.5 text-sm">
                <dt className="text-muted">Created</dt><dd>{formatDate(repo.created_at)}</dd>
                <dt className="text-muted">Last update</dt><dd>{timeAgo(repo.updated_at)}</dd>
                <dt className="text-muted">Last push</dt><dd>{timeAgo(repo.pushed_at)}</dd>
                <dt className="text-muted">Default branch</dt><dd className="font-mono text-xs">{repo.default_branch}</dd>
                {safeUrl(repo.homepage) && <><dt className="text-muted">Website</dt><dd className="truncate"><a className="text-accent-2 hover:underline" href={safeUrl(repo.homepage)} target="_blank" rel="noopener noreferrer nofollow">{repo.homepage.replace(/^https?:\/\//, "")}</a></dd></>}
              </dl>
            </Card>
          </aside>
        </div>
      )}

      {tab === "tech" && <TechTab q={structure} languages={d.languages} />}
      {tab === "install" && <InstallTab analysis={d.readme.analysis} q={structure} />}
      {tab === "structure" && <StructureTab q={structure} />}
      {tab === "activity" && (
        <Card title="Activity" icon={GitCommit}>
          {activity.isLoading && <Skeleton className="h-40" />}
          {activity.isError && <ErrorState key={activity.error.message} error={activity.error} onRetry={activity.refetch} />}
          {activity.data && <ActivityDetail a={activity.data} />}
        </Card>
      )}
      {tab === "health" && <HealthTab full={full} />}
      {tab === "ask" && <AskTab full={full} />}
      {tab === "deps" && <DependenciesTab full={full} />}
      {tab === "similar" && <SimilarTab full={full} />}
      {tab === "contribute" && <ContributeTab full={repo.full_name} />}
      {tab === "readme" && (
        <Card title="README" icon={FileCode2}>
          {d.readme.markdown ? <Readme markdown={d.readme.markdown} fullName={repo.full_name} branch={repo.default_branch} /> : <p className="text-sm italic text-muted">This repository has no README.</p>}
        </Card>
      )}
      </div>
    </div>
  );
}

function CreatorCard({ d }) {
  const o = d.owner;
  return (
    <Card title={d.original ? "Fork owner" : "Owner / creator"} icon={Users}>
      <div className="flex items-center gap-3">
        <img src={o.avatar_url} alt="" className="size-12 rounded-full bg-surface-2" />
        <div className="min-w-0">
          <p className="truncate font-medium">{o.name ?? o.login}</p>
          <Link to={`/u/${o.login}`} className="text-sm text-accent hover:underline">@{o.login} · view profile</Link>
        </div>
      </div>
      {o.bio && <p className="mt-3 text-sm text-text/85">{o.bio}</p>}
      <ul className="mt-3 space-y-1 text-sm text-muted">
        {o.company && <li><Building2 aria-hidden className="mr-1.5 inline size-4" />{o.company}</li>}
        {o.location && <li><MapPin aria-hidden className="mr-1.5 inline size-4" />{o.location}</li>}
      </ul>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
        <div><dt className="text-xs text-muted">Repos</dt><dd>{formatCompact(o.public_repos)}</dd></div>
        <div><dt className="text-xs text-muted">Followers</dt><dd>{formatCompact(o.followers)}</dd></div>
        <div><dt className="text-xs text-muted">Following</dt><dd>{formatCompact(o.following)}</dd></div>
      </dl>
      {d.original && (
        <div className="mt-4 rounded-md border border-warning/30 bg-warning/10 p-3 text-sm">
          This is a fork. The original project is{" "}
          <Link className="text-accent-2 hover:underline" to={`/repo/${d.original.full_name}`}>{d.original.full_name}</Link>{" "}
          by <a className="text-accent-2 hover:underline" href={d.original.owner.html_url} target="_blank" rel="noopener noreferrer">@{d.original.owner.login}</a>.
          {d.fork_of && d.fork_of.full_name !== d.original.full_name && <> Forked directly from {d.fork_of.full_name}.</>}
        </div>
      )}
    </Card>
  );
}

function LanguageBar({ languages }) {
  if (!languages.length) return <p className="text-sm text-muted">GitHub detected no languages.</p>;
  const top = languages.slice(0, 5);
  const other = Math.max(0, 100 - top.reduce((s, l) => s + l.percent, 0));
  const parts = other >= 0.1 ? [...top, { name: "Other", percent: Math.round(other * 10) / 10 }] : top;
  return (
    <>
      <div className="flex h-2 overflow-hidden rounded-full" role="img" aria-label={parts.map((p) => `${p.name} ${p.percent}%`).join(", ")}>
        {parts.map((p) => <span key={p.name} className="border-r-2 border-bg last:border-r-0" style={{ width: `${p.percent}%`, background: languageColor(p.name) }} />)}
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {parts.map((p) => (
          <li key={p.name} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: languageColor(p.name) }} />{p.name}<span className="ml-auto text-muted">{p.percent}%</span></li>
        ))}
      </ul>
    </>
  );
}

function ActivitySummary({ a }) {
  const items = [
    ["Last commit", a.last_commit_at ? timeAgo(a.last_commit_at) : "No commits found"],
    ["Commits (90 days)", a.commits_last_90_days_capped ? "100+" : formatNumber(a.commits_last_90_days)],
    ["Contributors", a.contributors == null ? "Not available" : formatNumber(a.contributors)],
    ["Latest release", a.latest_release ? `${a.latest_release.name ?? "release"}, ${timeAgo(a.latest_release.published_at)}` : "None published"],
    ["Open issues", formatNumber(a.open_issues)],
    ["Status", a.archived ? "Archived (read-only)" : a.fork ? "Fork" : "Active repository"],
  ];
  return (
    <>
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        {items.map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <p className="mt-3 text-xs text-muted">{a.note}</p>
    </>
  );
}

function ActivityDetail({ a }) {
  return (
    <div className="space-y-5">
      <ActivitySummary a={a} />
      <div>
        <h3 className="mb-2 text-sm font-medium">Recent commits</h3>
        {a.recent_commits.length === 0 ? <p className="text-sm text-muted">No commits found.</p> : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {a.recent_commits.map((c) => (
              <li key={c.sha} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2 text-sm">
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="font-mono text-xs text-accent-2">{c.sha}</a>
                <span className="min-w-0 flex-1 truncate">{c.message}</span>
                <span className="text-xs text-muted">{c.author} · {timeAgo(c.date)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function TechList({ title, items }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium">{title}</h3>
      <ul className="flex flex-wrap gap-2">
        {items.map((t) => (
          <li key={t.name} title={t.evidence.join("\n")} className="rounded-md border border-border bg-surface-2 px-2.5 py-1 text-sm">
            {t.name}<span className="ml-1.5 text-xs text-muted">{t.evidence[0]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TechTab({ q, languages }) {
  if (q.isLoading) return <Skeleton className="h-48 rounded-md" />;
  if (q.isError) return <ErrorState key={q.error.message} error={q.error} onRetry={q.refetch} />;
  const t = q.data.technologies;
  const empty = !t.frameworks.length && !t.libraries.length && !t.tools.length;
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
      <Card title="Detected technologies" icon={Package}>
        <div className="space-y-4">
          {empty && <p className="text-sm text-muted">No frameworks or tools were detected from the repository's files.</p>}
          <TechList title="Frameworks" items={t.frameworks} />
          <TechList title="Libraries" items={t.libraries} />
          <TechList title="Tools" items={t.tools} />
          {t.other_dependencies.length > 0 && (
            <details className="text-sm"><summary className="cursor-pointer text-muted">Other declared dependencies ({t.other_dependencies.length})</summary>
              <p className="mt-2 font-mono text-xs text-muted">{t.other_dependencies.map((x) => x.name).join(", ")}</p></details>
          )}
          <p className="text-xs text-muted">Detected only from files that exist in the repository (shown next to each item). Nothing is inferred from the name.</p>
        </div>
      </Card>
      <Card title="Languages (GitHub)" icon={FileCode2}><LanguageBar languages={languages} /></Card>
    </div>
  );
}

function InstallTab({ analysis, q }) {
  const { prerequisites, steps } = analysis.install;
  const hints = q.data?.install_hints ?? [];
  const groups = [["install", "Install"], ["env", "Configure environment"], ["run", "Run"], ["other", "Other commands"]];
  const copy = (cmd) => navigator.clipboard.writeText(cmd).then(() => toast.success("Copied"), () => toast.error("Couldn't copy"));
  return (
    <Card title="Installation guide" icon={Terminal}>
      {!steps.length && !prerequisites.length && !hints.length && (
        <p className="text-sm text-muted">The README has no installation commands we could find, and no setup files were detected. Check the README tab or the repository's docs.</p>
      )}
      {prerequisites.length > 0 && (
        <div className="mb-5"><h3 className="mb-2 text-sm font-medium">Prerequisites</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm">{prerequisites.map((p) => <li key={p.text}>{p.text}</li>)}</ul>
          <p className="mt-1 text-xs text-muted">From {prerequisites[0].source}</p></div>
      )}
      {groups.map(([kind, label]) => {
        const list = steps.filter((s) => s.kind === kind);
        if (!list.length) return null;
        return (
          <div key={kind} className="mb-5">
            <h3 className="mb-2 text-sm font-medium">{label}</h3>
            <ul className="space-y-1.5">
              {list.map((s) => (
                <li key={s.command} className="group flex items-center gap-2 rounded-md border border-border bg-bg px-3 py-2">
                  <code className="min-w-0 flex-1 overflow-x-auto font-mono text-xs whitespace-pre">{s.command}</code>
                  <button type="button" onClick={() => copy(s.command)} className="text-xs text-muted hover:text-text">Copy</button>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-muted">From {[...new Set(list.map((s) => s.source))].join(", ")}</p>
          </div>
        );
      })}
      {hints.length > 0 && (
        <div><h3 className="mb-2 text-sm font-medium">From the repository's files</h3>
          <ul className="space-y-1.5 text-sm">{hints.map((h) => (
            <li key={h.text + (h.command ?? "")}>{h.command ? <><code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs">{h.command}</code> <span className="text-muted">runs <code className="font-mono text-xs">{h.text}</code></span></> : h.text} <Source>{h.source}</Source></li>
          ))}</ul></div>
      )}
      <p className="mt-4 text-xs text-muted">Commands are copied exactly from the README or derived from files in the repository. Review them before running.</p>
    </Card>
  );
}

function StructureTab({ q }) {
  if (q.isLoading) return <Skeleton className="h-64 rounded-md" />;
  if (q.isError) return <ErrorState key={q.error.message} error={q.error} onRetry={q.refetch} />;
  const s = q.data.structure;
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
      <Card title={`Project structure (${formatNumber(s.total_files)} files)`} icon={FolderTree}>
        {s.layout && <p className="mb-3 text-sm">{s.layout}</p>}
        {q.data.project_type && <p className="mb-3 text-sm text-muted">Looks like a <strong className="text-text">{q.data.project_type}</strong>, based on the detected frameworks.</p>}
        <ul className="divide-y divide-border rounded-md border border-border text-sm">
          {s.folders.map((f) => (
            <li key={f.path} className="flex gap-3 px-3 py-2">
              <span className="font-mono text-accent-2">{f.path}/</span>
              <span className="flex-1 text-muted">{f.description ?? ""}</span>
              <span className="text-xs text-muted">{formatNumber(f.files)} files</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">Folder descriptions are common conventions, not read from the code. {s.truncated && "GitHub truncated this tree because the repository is very large."}</p>
      </Card>
      <div className="space-y-5">
        <Card title="Entry points" icon={GitBranch}>
          {s.entry_points.length ? <ul className="space-y-1 font-mono text-xs">{s.entry_points.map((p) => <li key={p}>{p}</li>)}</ul> : <p className="text-sm text-muted">None of the usual entry-point files found.</p>}
        </Card>
        <Card title="Configuration files" icon={Wrench}>
          {s.config_files.length ? <ul className="space-y-1 font-mono text-xs">{s.config_files.map((p) => <li key={p}>{p}</li>)}</ul> : <p className="text-sm text-muted">None found at the top level.</p>}
        </Card>
        {s.docs.length > 0 && <Card title="Docs" icon={FileCode2}><ul className="space-y-1 font-mono text-xs">{s.docs.map((p) => <li key={p}>{p}</li>)}</ul></Card>}
      </div>
    </div>
  );
}
