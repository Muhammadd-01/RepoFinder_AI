import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, History, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Button from "../../components/ui/Button";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import Skeleton from "../../components/ui/Skeleton";
import { api } from "../../lib/apiClient";
import { useAuth } from "../auth/authContext";
import { clearLocalHistory } from "../search/searchHistoryStore";
import { formatNumber, timeAgo } from "../../lib/format";
import { toastError } from "../../lib/errors";
import { confirm } from "../../lib/confirm";
import { writeSearch } from "../search/searchParams";

export default function HistoryPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const history = useQuery({ queryKey: ["history", user?.id], queryFn: ({ signal }) => api("/history", { auth: true, signal, params: { limit: 100 } }) });
  const views = useQuery({ queryKey: ["history", user?.id, "views"], queryFn: ({ signal }) => api("/views", { auth: true, signal, params: { limit: 50 } }) });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["history"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); };
  const onError = toastError;
  const removeOne = useMutation({ mutationFn: (id) => api(`/history/${id}`, { method: "DELETE", auth: true }), onSuccess: refresh, onError });
  const clearAll = useMutation({ mutationFn: () => api("/history", { method: "DELETE", auth: true }), onSuccess: () => { clearLocalHistory(); refresh(); toast.success("Search history cleared"); }, onError });
  const clearViews = useMutation({ mutationFn: () => api("/views", { method: "DELETE", auth: true }), onSuccess: () => { refresh(); toast.success("Recently viewed cleared"); }, onError });

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-5 py-8">
      <section className="space-y-4">
        <PageHeader title="Search history" description="Synced to your account. Only you can see it."
          actions={history.data?.items.length > 0 && <Button variant="secondary" size="sm" loading={clearAll.isPending} onClick={async () => { if (await confirm({ title: "Clear your search history?", text: "Every saved search entry is deleted. This can't be undone.", confirmLabel: "Clear all" })) clearAll.mutate(); }}><Trash2 aria-hidden className="size-4" />Clear all</Button>} />
        {history.isLoading && <Skeleton className="h-40 rounded-md" />}
        {history.isError && <ErrorState key={history.error.message} error={history.error} onRetry={history.refetch} />}
        {history.data && history.data.items.length === 0 && <EmptyState icon={History} title="No searches yet">Searches you make while signed in appear here.</EmptyState>}
        {history.data?.items.length > 0 && (
          <ul className="divide-y divide-border rounded-md border border-border bg-surface">
            {history.data.items.map((h) => (
              <li key={h.id} className="flex items-center gap-3 px-4 py-2.5">
                <Link to={`/search?${writeSearch({ q: h.query, filters: h.filters ?? {} })}`} className="min-w-0 flex-1 truncate text-sm hover:text-accent-2">{h.query}</Link>
                {Object.keys(h.filters ?? {}).length > 0 && <span className="text-xs text-muted">+ filters</span>}
                <span className="hidden text-xs text-muted sm:inline">{h.result_count != null && `${formatNumber(h.result_count)} results · `}{timeAgo(h.created_at)}</span>
                <button type="button" aria-label={`Delete “${h.query}” from history`} onClick={() => removeOne.mutate(h.id)} className="rounded p-1 text-muted hover:text-danger"><Trash2 aria-hidden className="size-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="space-y-4">
        <PageHeader title="Recently viewed"
          actions={views.data?.items.length > 0 && <Button variant="secondary" size="sm" loading={clearViews.isPending} onClick={async () => { if (await confirm({ title: "Clear recently viewed?", text: "This can't be undone.", confirmLabel: "Clear" })) clearViews.mutate(); }}><Trash2 aria-hidden className="size-4" />Clear</Button>} />
        {views.isLoading && <Skeleton className="h-32 rounded-md" />}
        {views.data && views.data.items.length === 0 && <EmptyState icon={Eye} title="Nothing viewed yet">Repositories you open appear here.</EmptyState>}
        {views.data?.items.length > 0 && (
          <ul className="divide-y divide-border rounded-md border border-border bg-surface">
            {views.data.items.map((v) => (
              <li key={v.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <Link to={`/repo/${v.repository_full_name}`} className="min-w-0 flex-1 truncate hover:text-accent-2">{v.repository_full_name}</Link>
                {v.primary_language && <span className="text-xs text-muted">{v.primary_language}</span>}
                <span className="text-xs text-muted">{timeAgo(v.viewed_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
