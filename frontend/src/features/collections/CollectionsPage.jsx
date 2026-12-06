import { useState } from "react";
import { Link } from "react-router-dom";
import { FolderOpen, Plus } from "lucide-react";
import Button from "../../components/ui/Button";
import PageHeader from "../../components/ui/PageHeader";
import SearchInput from "../../components/ui/SearchInput";
import TextField from "../../components/ui/TextField";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import Skeleton from "../../components/ui/Skeleton";
import { useCollectionMutations, useCollections } from "./useCollections";
import { useDebounced } from "../../lib/useDebounced";
import { timeAgo } from "../../lib/format";

export default function CollectionsPage() {
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const { data, isLoading, isError, error, refetch } = useCollections(q);
  const { create } = useCollectionMutations();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [showForm, setShowForm] = useState(false);

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-5 py-8">
      <PageHeader title="Collections" description="Group repositories by project, topic or anything you like."
        actions={<Button onClick={() => setShowForm((s) => !s)}><Plus aria-hidden className="size-4" />New collection</Button>} />
      {showForm && (
        <form className="space-y-3 rounded-md border border-border bg-surface p-4"
          onSubmit={(e) => { e.preventDefault(); create.mutate({ name: name.trim(), description: description.trim() || null }, { onSuccess: () => { setName(""); setDescription(""); setShowForm(false); } }); }}>
          <TextField label="Name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <TextField label="Description (optional)" maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
          <Button type="submit" disabled={!name.trim()} loading={create.isPending}>Create</Button>
        </form>
      )}
      <SearchInput label="Search collections" placeholder="Search collections…" value={search} onChange={setSearch} />
      {isLoading && <div className="grid gap-3 sm:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-24 rounded-md" />)}</div>}
      {isError && <ErrorState key={error.message} error={error} onRetry={refetch} />}
      {data && data.items.length === 0 && (
        <EmptyState icon={FolderOpen} title={q ? "No matching collections" : "No collections yet"}>
          {q ? "Try another word." : "Create one here, or use “Add to collection” on any repository."}
        </EmptyState>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {data?.items.map((c) => (
          <li key={c.id}>
            <Link to={`/collections/${c.id}`} className="block h-full rounded-md border border-border bg-surface p-4 hover:border-accent">
              <h2 className="font-semibold">{c.name}</h2>
              {c.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{c.description}</p>}
              <p className="mt-2 text-xs text-muted">{c.repository_count} {c.repository_count === 1 ? "repository" : "repositories"} · updated {timeAgo(c.updated_at)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
