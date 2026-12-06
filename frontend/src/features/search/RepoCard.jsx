import { Link } from "react-router-dom";
import { Archive, Bookmark, BookmarkCheck, CircleDot, ExternalLink, GitCompare, GitFork, Lock, Scale, Star } from "lucide-react";
import clsx from "clsx";
import { toast } from "sonner";
import Button from "../../components/ui/Button";
import CloneMenu from "../repository/CloneMenu";
import LanguageDot from "../../components/ui/LanguageDot";
import { formatCompact, formatDate, timeAgo } from "../../lib/format";
import { MAX_COMPARE, toggleCompare, useCompareList } from "../compare/compareStore";
import { useAuth } from "../auth/authContext";

export function Stat({ icon: Icon, label, value, title }) {
  return (
    <span className="inline-flex items-center gap-1" title={title ?? label}>
      <Icon aria-hidden className="size-3.5" />
      <span className="sr-only">{label}: </span>
      {value}
    </span>
  );
}

/** "Matches 2 of 2 terms" as filled dots, from the server's match info. */
function MatchMeter({ match }) {
  if (!match?.terms) return null;
  const total = match.terms;
  const n = match.matched.length;
  return (
    <span
      className={clsx("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs", match.exact ? "bg-success/12 text-success" : "bg-warning/12 text-warning")}
      title={match.matched.length ? `Matched: ${match.matched.join(", ")}` : "No terms matched"}
    >
      <span aria-hidden className="flex gap-0.5">
        {Array.from({ length: Math.min(total, 6) }, (_, i) => (
          <span key={i} className={clsx("size-1.5 rounded-full", i < n ? "bg-current" : "bg-current/25")} />
        ))}
      </span>
      {match.exact ? "Exact match" : `${n} of ${total} terms`}
    </span>
  );
}

export default function RepoCard({ repo, saved, onToggleSave, saving, style, className }) {
  const { user } = useAuth();
  const compare = useCompareList();
  const inCompare = compare.includes(repo.full_name);

  function onCompare() {
    const result = toggleCompare(repo.full_name);
    if (result === "full") toast.error(`You can compare up to ${MAX_COMPARE} repositories. Remove one first.`);
    else toast.success(result === "added" ? `Added ${repo.full_name} to comparison` : "Removed from comparison");
  }

  const [owner, name] = repo.full_name.split("/");
  return (
    <article data-result style={style} className={clsx("card-hover flex scroll-mt-24 flex-col gap-3 rounded-lg border border-border bg-bg p-4 focus-within:border-accent/60 sm:p-5", className)}>
      <header className="flex items-start gap-3">
        <img src={`${repo.owner.avatar_url}${repo.owner.avatar_url?.includes("?") ? "&" : "?"}s=80`} alt="" loading="lazy" className="size-8 shrink-0 rounded-full border border-border bg-surface-2" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base">
            <Link to={`/repo/${owner}/${name}`} data-result-link className="text-accent hover:underline">
              {owner} / <span className="font-semibold">{name}</span>
            </Link>
          </h3>
          <p className="truncate text-xs text-muted">
            {repo.owner.type === "Organization" ? "Organization" : "User"} ·{" "}
            <Link to={`/u/${repo.owner.login}`} className="hover:text-accent hover:underline">
              @{repo.owner.login}
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1">
          {repo.category && repo.category !== "Other" && (
            <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted">{repo.category}</span>
          )}
          {repo.archived && (
            <span className="inline-flex items-center gap-1 rounded-full border border-warning/50 px-2 py-0.5 text-xs text-warning">
              <Archive aria-hidden className="size-3" /> Archived
            </span>
          )}
          {repo.fork && <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted">Fork</span>}
        </div>
      </header>

      {repo.match && <div><MatchMeter match={repo.match} /></div>}
      <p className={clsx("text-sm", repo.description ? "text-text" : "italic text-muted")}>
        {repo.description ?? "No description provided."}
      </p>

      {repo.topics.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Topics">
          {repo.topics.slice(0, 8).map((t) => (
            <li key={t}><Link to={`/search?q=${encodeURIComponent(t)}`} className="topic-pill">{t}</Link></li>
          ))}
          {repo.topics.length > 8 && <li className="px-1 text-xs text-muted">+{repo.topics.length - 8}</li>}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
        {repo.language && (
          <span className="inline-flex items-center gap-1.5">
            <LanguageDot name={repo.language} />
            {repo.language}
          </span>
        )}
        <Stat icon={Star} label="Stars" value={formatCompact(repo.stars)} />
        <Stat icon={GitFork} label="Forks" value={formatCompact(repo.forks)} />
        <Stat icon={CircleDot} label="Open issues" value={formatCompact(repo.open_issues)} />
        {repo.license?.spdx_id && repo.license.spdx_id !== "NOASSERTION" && (
          <Stat icon={Scale} label="License" value={repo.license.spdx_id} />
        )}
        <span title={formatDate(repo.updated_at)}>Updated {timeAgo(repo.updated_at)}</span>
        <span>Created {formatDate(repo.created_at)}</span>
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-border-muted pt-3">
        <Button as={Link} to={`/repo/${owner}/${name}`} size="sm">
          Explore
        </Button>
        <Button as="a" href={repo.html_url} target="_blank" rel="noopener noreferrer" variant="secondary" size="sm">
          <ExternalLink aria-hidden className="size-4" /> GitHub
        </Button>
        {user ? (
          <Button variant="secondary" size="sm" onClick={() => onToggleSave(repo)} loading={saving} aria-pressed={saved}>
            {saved ? <BookmarkCheck aria-hidden className="size-4 text-accent" /> : <Bookmark aria-hidden className="size-4" />}
            {saved ? "Saved" : "Save"}
          </Button>
        ) : null}
        <Button variant="secondary" size="sm" onClick={onCompare} aria-pressed={inCompare}>
          <GitCompare aria-hidden className={clsx("size-4", inCompare && "text-accent")} />
          {inCompare ? "Comparing" : "Compare"}
        </Button>
        <div className="ml-auto">
          {user ? (
            <CloneMenu fullName={repo.full_name} defaultBranch={repo.default_branch} />
          ) : (
            <Link to="/login" className="group/lock inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-accent" title="Saving and cloning need a free account">
              <Lock aria-hidden className="size-3.5 transition-transform group-hover/lock:-rotate-12" /> Sign in to save or clone
            </Link>
          )}
        </div>
      </footer>
    </article>
  );
}
