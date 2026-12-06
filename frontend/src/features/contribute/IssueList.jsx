import { Link } from "react-router-dom";
import { ExternalLink, MessageSquare, CircleDot } from "lucide-react";
import { timeAgo } from "../../lib/format";

/** A label: colour dot carries GitHub's label colour; the text stays in text colours. */
function Label({ name, color }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted">
      <span aria-hidden className="size-2 rounded-full" style={{ background: color ? `#${color}` : "var(--color-muted)" }} />
      {name}
    </span>
  );
}

export default function IssueList({ items, showRepo = true }) {
  return (
    <ul className="stagger space-y-3">
      {items.map((issue, i) => (
        <li key={issue.id} style={{ "--i": i }}>
          <article className="card-hover group flex gap-3 rounded-lg border border-border bg-bg p-4">
            <CircleDot aria-hidden className="pop-z mt-0.5 size-4 shrink-0 text-success" />
            <div className="min-w-0 flex-1 space-y-1.5">
              {showRepo && (
                <Link to={`/repo/${issue.repository_full_name}`} className="text-xs font-medium text-muted hover:text-accent">
                  {issue.repository_full_name}
                </Link>
              )}
              <h3 className="text-sm font-semibold leading-snug">
                <a href={issue.url} target="_blank" rel="noopener noreferrer" className="hover:text-accent">
                  {issue.title} <span className="font-normal text-muted">#{issue.number}</span>
                </a>
              </h3>
              {issue.excerpt && <p className="line-clamp-2 text-xs text-muted">{issue.excerpt}</p>}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {issue.labels.map((l) => <Label key={l.name} {...l} />)}
              </div>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-muted">
                <span>Opened {timeAgo(issue.created_at)}{issue.author && <> by {issue.author}</>}</span>
                <span>Updated {timeAgo(issue.updated_at)}</span>
                <span className="inline-flex items-center gap-1"><MessageSquare aria-hidden className="size-3" />{issue.comments}</span>
              </p>
            </div>
            <a href={issue.url} target="_blank" rel="noopener noreferrer" aria-label={`Open issue #${issue.number} on GitHub`}
              className="self-start rounded-md p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-accent">
              <ExternalLink aria-hidden className="size-4" />
            </a>
          </article>
        </li>
      ))}
    </ul>
  );
}
