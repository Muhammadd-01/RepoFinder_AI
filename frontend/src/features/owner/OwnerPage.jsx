import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Building2, CalendarDays, ExternalLink, Link2, MapPin, Search, Star, Users } from "lucide-react";
import { api } from "../../lib/apiClient";
import RepoCard from "../search/RepoCard";
import { useToggleBookmark } from "../bookmarks/useBookmarks";
import Button from "../../components/ui/Button";
import LanguageDot from "../../components/ui/LanguageDot";
import SearchInput from "../../components/ui/SearchInput";
import Skeleton from "../../components/ui/Skeleton";
import ErrorState from "../../components/ui/ErrorState";
import { formatCompact, formatDate } from "../../lib/format";

const safeUrl = (u) => (!u ? null : /^https?:\/\//i.test(u) ? u : `https://${u}`);

export default function OwnerPage() {
  const { login } = useParams();
  const [filter, setFilter] = useState("");
  const [language, setLanguage] = useState("");
  const bookmarks = useToggleBookmark();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["owner", login.toLowerCase()],
    queryFn: ({ signal }) => api(`/owners/${encodeURIComponent(login)}`, { signal }),
    staleTime: 15 * 60_000,
  });

  useEffect(() => {
    document.title = `${data?.profile.name || login} · RepoFinder AI`;
  }, [data, login]);

  const repos = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return (data?.repositories ?? []).filter(
      (r) =>
        (!language || r.language === language) &&
        (!needle || r.name.toLowerCase().includes(needle) || (r.description ?? "").toLowerCase().includes(needle))
    );
  }, [data, filter, language]);

  if (isLoading)
    return (
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 md:grid-cols-[280px_1fr]">
        <div className="space-y-3"><Skeleton className="aspect-square w-full rounded-full" /><Skeleton className="h-6 w-2/3" /></div>
        <div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-36 w-full" />)}</div>
      </div>
    );
  if (isError) return <div className="mx-auto max-w-3xl px-5 py-10"><ErrorState key={error.message} error={error} onRetry={refetch} /></div>;

  const p = data.profile;
  const blog = safeUrl(p.blog);
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 md:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="space-y-4 md:sticky md:top-20 md:self-start">
        <img src={`${p.avatar_url}${p.avatar_url?.includes("?") ? "&" : "?"}s=460`} alt="" className="aspect-square w-40 rounded-full border border-border md:w-full" />
        <div>
          <h1 className="text-2xl font-semibold leading-tight">{p.name || p.login}</h1>
          <p className="text-lg font-light text-muted">{p.login}</p>
        </div>
        {p.bio && <p className="text-sm">{p.bio}</p>}
        <Button as="a" href={p.html_url} target="_blank" rel="noopener noreferrer" variant="secondary" className="w-full">
          <ExternalLink aria-hidden className="size-4" /> View on GitHub
        </Button>
        {p.type !== "Organization" && (
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <Users aria-hidden className="size-4" />
            <strong className="text-text">{formatCompact(p.followers)}</strong> followers ·{" "}
            <strong className="text-text">{formatCompact(p.following)}</strong> following
          </p>
        )}
        <ul className="space-y-1.5 text-sm">
          {p.company && <li className="flex items-center gap-2"><Building2 aria-hidden className="size-4 text-muted" />{p.company}</li>}
          {p.location && <li className="flex items-center gap-2"><MapPin aria-hidden className="size-4 text-muted" />{p.location}</li>}
          {blog && <li className="flex items-center gap-2 truncate"><Link2 aria-hidden className="size-4 shrink-0 text-muted" /><a className="link truncate" href={blog} target="_blank" rel="noopener noreferrer">{p.blog}</a></li>}
          {p.created_at && <li className="flex items-center gap-2 text-muted"><CalendarDays aria-hidden className="size-4" />On GitHub since {formatDate(p.created_at)}</li>}
        </ul>
      </aside>

      <div className="min-w-0 space-y-5">
        <dl className="grid grid-cols-3 gap-3">
          {[
            ["Public repositories", formatCompact(p.public_repos)],
            ["Stars on top 30", formatCompact(data.top_stars)],
            ["Account type", p.type === "Organization" ? "Organization" : "User"],
          ].map(([k, v]) => (
            <div key={k} className="box p-4">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="mt-1 text-xl font-semibold">{v}</dd>
            </div>
          ))}
        </dl>

        {data.languages.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by language">
            <button type="button" onClick={() => setLanguage("")} aria-pressed={!language}
              className={`rounded-full border px-3 py-1 text-xs ${!language ? "border-accent bg-accent/10 text-accent" : "border-border text-muted hover:text-text"}`}>
              All
            </button>
            {data.languages.map((l) => (
              <button key={l.name} type="button" onClick={() => setLanguage(language === l.name ? "" : l.name)} aria-pressed={language === l.name}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${language === l.name ? "border-accent bg-accent/10 text-accent" : "border-border text-muted hover:text-text"}`}>
                <LanguageDot name={l.name} className="size-2.5" />{l.name} <span className="opacity-70">{l.repos}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <h2 className="flex items-center gap-2 font-semibold">
            <Star aria-hidden className="size-4 text-muted" /> Top repositories
            <span className="counter">{data.repository_count > 30 ? "30+" : data.repository_count}</span>
          </h2>
          <div className="w-full sm:w-64">
            <SearchInput label="Find a repository" placeholder="Find a repository…" value={filter} onChange={setFilter} />
          </div>
        </div>

        {repos.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">No repositories match.</p>
        ) : (
          <div className="space-y-3">
            {repos.map((r) => (
              <RepoCard key={r.id} repo={r} saved={bookmarks.isSaved(r.full_name)} saving={bookmarks.pending === r.full_name} onToggleSave={bookmarks.toggle} />
            ))}
          </div>
        )}
        {data.repository_count > 30 && (
          <p className="text-center text-sm">
            <Link className="link inline-flex items-center gap-1" to={`/search?q=${encodeURIComponent(`user:${p.login}`)}`}>
              <Search aria-hidden className="size-3.5" /> Search all {formatCompact(data.repository_count)} repositories
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
