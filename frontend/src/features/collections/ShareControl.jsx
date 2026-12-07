import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Globe, Lock } from "lucide-react";
import clsx from "clsx";
import { toast } from "sonner";
import { toastError } from "../../lib/errors";
import { confirm } from "../../lib/confirm";
import { api } from "../../lib/apiClient";

/** Public/private switch with a copyable read-only link. */
export default function ShareControl({ collection }) {
  const qc = useQueryClient();
  const [copied, setCopied] = useState(false);
  const share = useMutation({
    mutationFn: (pub) => api(`/collections/${collection.id}/share`, { method: "POST", auth: true, body: { public: pub } }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["collections"] });
      qc.invalidateQueries({ queryKey: ["collection", collection.id] });
      toast.success(res.is_public ? "Anyone with the link can now view this collection" : "Collection is private again");
    },
    onError: toastError,
  });
  const isPublic = share.data?.is_public ?? collection.is_public;
  const slug = share.data?.share_slug ?? collection.share_slug;
  const url = slug ? `${window.location.origin}/c/${slug}` : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Couldn't copy. Select the link and copy it manually.");
    }
  }

  return (
    <div className={clsx("rounded-lg border p-4 transition-colors", isPublic ? "border-accent/40 bg-accent/5" : "border-border bg-surface")}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={clsx("flex size-9 items-center justify-center rounded-full", isPublic ? "bg-accent/15 text-accent" : "bg-surface-2 text-muted")}>
          {isPublic ? <Globe aria-hidden className="size-4" /> : <Lock aria-hidden className="size-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{isPublic ? "Shared with a link" : "Private"}</p>
          <p className="text-xs text-muted">
            {isPublic ? "Anyone with the link can view the list. Your name, notes and other collections stay private." : "Only you can see this collection."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isPublic}
          aria-label="Share this collection with a link"
          disabled={share.isPending}
          onClick={async () => {
            // Making something public deserves a second look; making it private doesn't.
            if (isPublic || (await confirm({ tone: "info", title: "Share this collection?", text: "Anyone with the link will be able to see its name, description and repositories.", confirmLabel: "Share" }))) share.mutate(!isPublic);
          }}
          className={clsx("relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 disabled:opacity-60", isPublic ? "bg-accent" : "bg-border")}
        >
          <span className={clsx("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]", isPublic && "translate-x-5")} />
        </button>
      </div>
      {isPublic && url && (
        <div className="mt-3 flex animate-pop items-center gap-2">
          <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Share link" className="h-8 min-w-0 flex-1 rounded-md border border-border bg-bg px-2.5 font-mono text-xs" />
          <button type="button" onClick={copy} className="press flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface-2 px-3 text-xs font-medium hover:bg-border/60">
            {copied ? <Check aria-hidden className="size-3.5 animate-icon-swap text-success" /> : <Copy aria-hidden className="size-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
    </div>
  );
}
