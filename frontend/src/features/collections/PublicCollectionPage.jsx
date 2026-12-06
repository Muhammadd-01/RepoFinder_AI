import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FolderOpen, Globe, Star } from "lucide-react";
import { api } from "../../lib/apiClient";
import Skeleton from "../../components/ui/Skeleton";
import ErrorState from "../../components/ui/ErrorState";
import LanguageDot from "../../components/ui/LanguageDot";
import { formatCompact, formatDate } from "../../lib/format";

/** Read-only view of a collection its owner chose to share. */
export default function PublicCollectionPage() {
  const { slug } = useParams();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["public-collection", slug],
    queryFn: ({ signal }) => api(`/public/collections/${encodeURIComponent(slug)}`, { signal }),
    retry: false,
  });
  useEffect(() => {
    document.title = `${data?.name ?? "Shared collection"} · RepoFinder AI`;
  }, [data]);

  if (isLoading) return <div className="mx-auto max-w-4xl space-y-3 px-5 py-10"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>;
  if (isError) return <div className="mx-auto max-w-3xl px-5 py-10"><ErrorState key={error.message} error={error} onRetry={refetch} /></div>;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-5 py-10">
      <header className="space-y-2">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-xs text-muted">
          <Globe aria-hidden className="size-3" /> Shared collection
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">{data.name}</h1>
        {data.description && <p className="max-w-2xl text-muted">{data.description}</p>}
        <p className="text-xs text-muted">{data.items.length} repositories · updated {formatDate(data.updated_at)}</p>
      </header>
      {data.items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted"><FolderOpen aria-hidden className="mx-auto mb-2 size-6" />This collection is empty.</p>
      ) : (
        <ul className="stagger grid gap-3 sm:grid-cols-2">
          {data.items.map((r, i) => (
            <li key={r.repository_full_name} style={{ "--i": i }}>
              <Link to={`/repo/${r.repository_full_name}`} className="card-hover flex h-full flex-col gap-2 rounded-lg border border-border bg-bg p-4">
                <span className="font-semibold text-accent">{r.repository_full_name}</span>
                <p className="line-clamp-2 text-sm text-muted">{r.description ?? "No description."}</p>
                <div className="mt-auto flex items-center gap-3 text-xs text-muted">
                  {r.primary_language && <span className="inline-flex items-center gap-1"><LanguageDot name={r.primary_language} className="size-2.5" />{r.primary_language}</span>}
                  {r.stars != null && <span className="inline-flex items-center gap-1"><Star aria-hidden className="size-3" />{formatCompact(r.stars)}</span>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-border pt-6 text-center text-sm text-muted">
        Made with RepoFinder. <Link to="/" className="link">Find repositories by describing them →</Link>
      </p>
    </div>
  );
}
