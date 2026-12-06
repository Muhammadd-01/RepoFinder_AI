import { Link } from "react-router-dom";
import { History, Star, X } from "lucide-react";
import LanguageDot from "../../components/ui/LanguageDot";
import { formatCompact, timeAgo } from "../../lib/format";
import { clearRecentRepos, useRecentRepos } from "./recentRepos";

/** Horizontal strip of repositories opened recently in this browser. */
export default function RecentlyViewed({ limit = 6 }) {
  const recent = useRecentRepos().slice(0, limit);
  if (recent.length === 0) return null;
  return (
    <section aria-labelledby="recent-title" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 id="recent-title" className="flex items-center gap-2 text-sm font-semibold">
          <History aria-hidden className="size-4 text-accent" /> Recently viewed
        </h2>
        <button type="button" onClick={clearRecentRepos} className="inline-flex items-center gap-1 text-xs text-muted transition-colors hover:text-danger">
          <X aria-hidden className="size-3.5" /> Clear
        </button>
      </div>
      <ul className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {recent.map((r, i) => (
          <li key={r.full_name} style={{ "--i": i }}>
            <Link to={`/repo/${r.full_name}`} className="card-hover group flex h-full flex-col gap-1.5 rounded-lg border border-border bg-surface p-3.5">
              <span className="flex items-center gap-2">
                {r.avatar_url && <img src={`${r.avatar_url}${r.avatar_url.includes("?") ? "&" : "?"}s=40`} alt="" className="size-5 rounded-full" loading="lazy" />}
                <span className="truncate text-sm font-semibold text-accent group-hover:underline">{r.full_name}</span>
              </span>
              {r.description && <span className="line-clamp-2 text-xs text-muted">{r.description}</span>}
              <span className="mt-auto flex items-center gap-3 pt-1 text-xs text-muted">
                {r.language && <span className="inline-flex items-center gap-1"><LanguageDot name={r.language} />{r.language}</span>}
                <span className="inline-flex items-center gap-1"><Star aria-hidden className="size-3" />{formatCompact(r.stars)}</span>
                <span className="ml-auto">{timeAgo(r.viewed_at)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
