import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bookmark, ExternalLink, Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Button from "../../components/ui/Button";
import PageHeader from "../../components/ui/PageHeader";
import SearchInput from "../../components/ui/SearchInput";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import Skeleton from "../../components/ui/Skeleton";
import AddToCollection from "../collections/AddToCollection";
import CloneMenu from "../repository/CloneMenu";
import { useBookmarks } from "./useBookmarks";
import { useDebounced } from "../../lib/useDebounced";
import { api } from "../../lib/apiClient";
import { toastError } from "../../lib/errors";
import { confirm } from "../../lib/confirm";
import { formatCompact, timeAgo } from "../../lib/format";

function NoteEditor({ bookmark, onDone }) {
  const qc = useQueryClient();
  const [note, setNote] = useState(bookmark.personal_note ?? "");
  const save = useMutation({
    mutationFn: () => api(`/bookmarks/${bookmark.id}`, { method: "PATCH", auth: true, body: { personal_note: note.trim() || null } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["bookmarks"] }); toast.success("Note saved"); onDone(); },
    onError: toastError,
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="space-y-2">
      <textarea aria-label="Personal note" maxLength={5000} rows={3} value={note} onChange={(e) => setNote(e.target.value)} autoFocus
        className="w-full rounded-md border border-border bg-surface-2 p-2.5 text-sm focus:border-accent focus:outline-none" />
      <div className="flex gap-2"><Button type="submit" size="sm" loading={save.isPending}>Save note</Button><Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button></div>
    </form>
  );
}

export default function BookmarksPage() {
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const { data, isLoading, isError, error, refetch } = useBookmarks(q);
  const [editing, setEditing] = useState(null);
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: (id) => api(`/bookmarks/${id}`, { method: "DELETE", auth: true }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["bookmarks"] }); qc.invalidateQueries({ queryKey: ["dashboard"] }); toast.success("Bookmark removed"); },
    onError: toastError,
  });

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-5 py-8">
      <PageHeader title="Saved repositories" description="Your bookmarks, with personal notes. Synced to your account." />
      <SearchInput label="Search bookmarks" placeholder="Search by name, description or note…" value={search} onChange={setSearch} />
      {isLoading && <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-md" />)}</div>}
      {isError && <ErrorState key={error.message} error={error} onRetry={refetch} />}
      {data && data.items.length === 0 && (
        <EmptyState icon={Bookmark} title={q ? "No matching bookmarks" : "No saved repositories yet"}
          action={!q && <Button as={Link} to="/search">Find repositories</Button>}>
          {q ? "Try another word." : "Use Save on any search result or repository page."}
        </EmptyState>
      )}
      <ul className="space-y-3">
        {data?.items.map((b) => {
          const [owner, name] = b.repository_full_name.split("/");
          return (
            <li key={b.id} className="space-y-3 rounded-md border border-border bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link to={`/repo/${owner}/${name}`} className="font-semibold hover:text-accent-2">{b.repository_full_name}</Link>
                  <p className="text-sm text-muted">{b.description ?? "No description."}</p>
                  <p className="mt-1 flex gap-3 text-xs text-muted">
                    {b.primary_language && <span>{b.primary_language}</span>}
                    <span><Star aria-hidden className="mr-0.5 inline size-3" />{formatCompact(b.stars)} when saved</span>
                    <span>Saved {timeAgo(b.created_at)}</span>
                  </p>
                </div>
              </div>
              {editing === b.id ? <NoteEditor bookmark={b} onDone={() => setEditing(null)} /> : b.personal_note && (
                <p className="rounded-md bg-surface-2 px-3 py-2 text-sm whitespace-pre-wrap">{b.personal_note}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => setEditing(b.id)}><Pencil aria-hidden className="size-4" />{b.personal_note ? "Edit note" : "Add note"}</Button>
                <AddToCollection repo={b} size="sm" />
                <Button as="a" size="sm" variant="secondary" href={b.repository_url} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden className="size-4" />GitHub</Button>
                <CloneMenu fullName={b.repository_full_name} />
                <Button size="sm" variant="ghost" className="ml-auto text-danger hover:text-danger" loading={remove.isPending && remove.variables === b.id}
                  onClick={async () => {
                    if (await confirm({ title: `Remove ${b.repository_full_name}?`, text: b.personal_note ? "Your personal note is deleted too." : "You can save it again later.", confirmLabel: "Remove" })) remove.mutate(b.id);
                  }}><Trash2 aria-hidden className="size-4" />Remove</Button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
