import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import Button from "../../components/ui/Button";
import { activeFilterCount } from "./searchParams";

const field = "h-9 w-full rounded-md border border-border bg-surface-2 px-2.5 text-sm text-text focus:border-accent focus:outline-none";

function Labeled({ label, children }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-muted">{label}</span>
      {children}
    </label>
  );
}

/** Optional refinements. Searching never requires opening this. */
export default function FilterPanel({ filters, onApply }) {
  const [open, setOpen] = useState(activeFilterCount(filters) > 0);
  const [draft, setDraft] = useState(filters);
  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.type === "checkbox" ? e.target.checked || undefined : e.target.value || undefined }));
  const count = activeFilterCount(filters);

  return (
    <section aria-label="Advanced search" className="rounded-md border border-border bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setDraft(filters);
          setOpen((o) => !o);
        }}
        className="flex w-full items-center gap-2 px-4 py-3 text-sm text-muted hover:text-text"
      >
        <SlidersHorizontal aria-hidden className="size-4" />
        Advanced filters (optional)
        {count > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-on-accent">{count}</span>}
      </button>
      {open && (
        <form
          className="border-t border-border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            onApply(draft);
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Labeled label="Language"><input className={field} placeholder="e.g. Python" value={draft.language ?? ""} onChange={set("language")} /></Labeled>
            <Labeled label="Min stars"><input className={field} type="number" min="0" value={draft.min_stars ?? ""} onChange={set("min_stars")} /></Labeled>
            <Labeled label="Min forks"><input className={field} type="number" min="0" value={draft.min_forks ?? ""} onChange={set("min_forks")} /></Labeled>
            <Labeled label="License"><input className={field} placeholder="e.g. mit" value={draft.license ?? ""} onChange={set("license")} /></Labeled>
            <Labeled label="Topic"><input className={field} placeholder="e.g. machine-learning" value={draft.topic ?? ""} onChange={set("topic")} /></Labeled>
            <Labeled label="Owner (user or org)"><input className={field} placeholder="e.g. vercel" value={draft.owner ?? ""} onChange={set("owner")} /></Labeled>
            <Labeled label="Created after"><input className={field} type="date" value={draft.created_after ?? ""} onChange={set("created_after")} /></Labeled>
            <Labeled label="Updated after"><input className={field} type="date" value={draft.pushed_after ?? ""} onChange={set("pushed_after")} /></Labeled>
            <Labeled label="Archived">
              <select className={field} value={draft.archived ?? "any"} onChange={set("archived")}>
                <option value="any">Include archived</option>
                <option value="exclude">Hide archived</option>
                <option value="only">Only archived</option>
              </select>
            </Labeled>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" className="size-4 accent-accent" checked={draft.include_forks === true || draft.include_forks === "true"} onChange={set("include_forks")} />
              Include forks
            </label>
          </div>
          <p className="mt-3 text-xs text-muted">GitHub hides forks from search unless you include them. Filters narrow results; they're never added automatically.</p>
          <div className="mt-3 flex gap-2">
            <Button type="submit" size="sm">Apply filters</Button>
            <Button size="sm" variant="ghost" onClick={() => { setDraft({}); onApply({}); }}>Clear all</Button>
          </div>
        </form>
      )}
    </section>
  );
}
