import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Download, FolderOpen, Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { collectionToMarkdown, downloadText, slugify } from "../../lib/collectionMarkdown";
import Button from "../../components/ui/Button";
import TextField from "../../components/ui/TextField";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import Skeleton from "../../components/ui/Skeleton";
import { useCollection, useCollectionMutations } from "./useCollections";
import ShareControl from "./ShareControl";
import { formatCompact, timeAgo } from "../../lib/format";

export default function CollectionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch } = useCollection(id);
  const m = useCollectionMutations();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });

  if (isLoading) return <div className="mx-auto max-w-4xl space-y-3 px-5 py-8"><Skeleton className="h-8 w-1/3" /><Skeleton className="h-24 rounded-md" /></div>;
  if (isError) return <div className="mx-auto max-w-4xl px-5 py-8"><ErrorState key={error.message} error={error} onRetry={refetch} /></div>;

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-5 py-8">
      <Link to="/collections" className="inline-flex items-center gap-1 text-sm text-muted hover:text-text"><ArrowLeft aria-hidden className="size-4" />All collections</Link>
      {editing ? (
        <form className="space-y-3 rounded-md border border-border bg-surface p-4"
          onSubmit={(e) => { e.preventDefault(); m.update.mutate({ id, name: form.name.trim(), description: form.description.trim() || null }, { onSuccess: () => setEditing(false) }); }}>
          <TextField label="Name" required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label="Description" maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="flex gap-2"><Button type="submit" loading={m.update.isPending} disabled={!form.name.trim()}>Save</Button><Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button></div>
        </form>
      ) : (
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div><h1 className="text-2xl font-semibold">{data.name}</h1>{data.description && <p className="mt-1 text-sm text-muted">{data.description}</p>}</div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={data.items.length === 0} title="Download as a Markdown list (awesome-list style)"
              onClick={() => { downloadText(`${slugify(data.name)}.md`, collectionToMarkdown(data)); toast.success("Markdown file downloaded"); }}>
              <Download aria-hidden className="size-4" />Export .md
            </Button>
            <Button variant="secondary" size="sm" onClick={() => { setForm({ name: data.name, description: data.description ?? "" }); setEditing(true); }}><Pencil aria-hidden className="size-4" />Edit</Button>
            {confirmDelete ? (
              <>
                <Button size="sm" className="bg-danger hover:bg-danger/80" loading={m.remove.isPending}
                  onClick={() => m.remove.mutate(id, { onSuccess: () => navigate("/collections") })}>Delete collection</Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button>
              </>
            ) : <Button variant="ghost" size="sm" className="text-danger" onClick={() => setConfirmDelete(true)}><Trash2 aria-hidden className="size-4" />Delete</Button>}
          </div>
        </header>
      )}
      {!editing && <ShareControl collection={data} />}
      {confirmDelete && <p className="text-sm text-warning">This deletes the collection and its list. Your bookmarks are not affected.</p>}
      {data.items.length === 0 ? (
        <EmptyState icon={FolderOpen} title="This collection is empty">Use “Add to collection” on a repository or bookmark.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {data.items.map((r) => {
            const [owner, name] = r.repository_full_name.split("/");
            return (
              <li key={r.id} className="card-hover flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-4">
                <div className="min-w-0 flex-1">
                  <Link to={`/repo/${owner}/${name}`} className="font-semibold hover:text-accent-2">{r.repository_full_name}</Link>
                  {r.description && <p className="truncate text-sm text-muted">{r.description}</p>}
                  <p className="mt-0.5 flex gap-3 text-xs text-muted">{r.primary_language && <span>{r.primary_language}</span>}{r.stars != null && <span><Star aria-hidden className="mr-0.5 inline size-3" />{formatCompact(r.stars)}</span>}<span>Added {timeAgo(r.added_at)}</span></p>
                </div>
                <Button size="sm" variant="ghost" className="text-danger" onClick={() => m.removeRepo.mutate({ id, itemId: r.id })}><Trash2 aria-hidden className="size-4" />Remove</Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
