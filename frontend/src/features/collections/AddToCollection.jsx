import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FolderPlus, Plus } from "lucide-react";
import { toast } from "sonner";
import Button from "../../components/ui/Button";
import { useAuth } from "../auth/authContext";
import { collectionItem, useCollectionMutations, useCollections } from "./useCollections";

export default function AddToCollection({ repo, size = "md" }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const ref = useRef(null);
  const { data } = useCollections();
  const m = useCollectionMutations();

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => (e.type === "keydown" ? e.key === "Escape" : !ref.current?.contains(e.target)) && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  function toggle() {
    if (!user) {
      toast("Sign in to organize repositories into collections", { action: { label: "Sign in", onClick: () => navigate(`/login?next=${encodeURIComponent(location.pathname)}`) } });
      return;
    }
    setOpen((o) => !o);
  }
  const add = (id) => m.addRepo.mutate({ id, repo: collectionItem(repo) }, { onSuccess: () => setOpen(false) });
  async function createAndAdd(e) {
    e.preventDefault();
    if (!name.trim()) return;
    const col = await m.create.mutateAsync({ name: name.trim() });
    setName("");
    add(col.id);
  }

  return (
    <div className="relative" ref={ref}>
      <Button variant="secondary" size={size} onClick={toggle} aria-haspopup="dialog" aria-expanded={open}>
        <FolderPlus aria-hidden className="size-4" /> Add to collection
      </Button>
      {open && (
        <div role="dialog" aria-label="Add to collection" className="absolute left-0 z-30 mt-1.5 w-72 rounded-md border border-border bg-surface p-2 shadow-xl">
          <ul className="max-h-60 overflow-y-auto">
            {(data?.items ?? []).map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => add(c.id)} disabled={m.addRepo.isPending}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm hover:bg-surface-2">
                  <span className="truncate">{c.name}</span><span className="text-xs text-muted">{c.repository_count}</span>
                </button>
              </li>
            ))}
            {data && data.items.length === 0 && <li className="px-2.5 py-2 text-sm text-muted">No collections yet.</li>}
          </ul>
          <form onSubmit={createAndAdd} className="mt-2 flex gap-1.5 border-t border-border pt-2">
            <input aria-label="New collection name" placeholder="New collection…" maxLength={100} value={name} onChange={(e) => setName(e.target.value)}
              className="h-8 min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2 text-sm focus:border-accent focus:outline-none" />
            <Button type="submit" size="sm" disabled={!name.trim()} loading={m.create.isPending} aria-label="Create and add"><Plus aria-hidden className="size-4" /></Button>
          </form>
          <Link to="/collections" className="mt-1 block px-2.5 py-1 text-xs text-muted hover:text-text">Manage collections</Link>
        </div>
      )}
    </div>
  );
}
