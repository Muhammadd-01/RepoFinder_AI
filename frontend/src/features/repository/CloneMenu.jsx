import { useEffect, useRef, useState } from "react";
import { ChevronDown, Code2, Copy, Download, GitBranch, Monitor } from "lucide-react";
import { toast } from "sonner";
import Button from "../../components/ui/Button";
import { buildCloneLinks } from "../../lib/cloneLinks";

export default function CloneMenu({ fullName, defaultBranch, size = "sm" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const links = buildCloneLinks(fullName, defaultBranch);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (e.type === "keydown" ? e.key === "Escape" : !ref.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!links) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(links.cloneCommand);
      toast.success("Clone command copied. Paste it in a terminal.");
    } catch {
      toast.error("Couldn't copy. Select the command manually.");
    }
    setOpen(false);
  }

  const item = "flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-sm hover:bg-surface-2";
  return (
    <div className="relative" ref={ref}>
      <Button variant="secondary" size={size} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <GitBranch aria-hidden className="size-4" /> Clone <ChevronDown aria-hidden className="size-3.5" />
      </Button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-1.5 w-72 rounded-md border border-border bg-surface p-1.5 shadow-xl">
          <a role="menuitem" className={item} href={links.githubDesktopUrl} onClick={() => setOpen(false)}>
            <Monitor aria-hidden className="mt-0.5 size-4 text-accent-2" />
            <span>Open in GitHub Desktop<span className="block text-xs text-muted">One click, then pick a folder</span></span>
          </a>
          <a role="menuitem" className={item} href={links.vscodeUrl} onClick={() => setOpen(false)}>
            <Code2 aria-hidden className="mt-0.5 size-4 text-accent-2" />
            <span>Clone in VS Code<span className="block text-xs text-muted">VS Code asks where to save it</span></span>
          </a>
          <button role="menuitem" type="button" className={item} onClick={copy}>
            <Copy aria-hidden className="mt-0.5 size-4 text-accent-2" />
            <span>Copy git clone command<span className="block truncate font-mono text-xs text-muted">{links.cloneCommand}</span></span>
          </button>
          <a role="menuitem" className={item} href={links.zipUrl} rel="noopener noreferrer" onClick={() => setOpen(false)}>
            <Download aria-hidden className="mt-0.5 size-4 text-accent-2" />
            <span>Download ZIP<span className="block text-xs text-muted">Code only, no git history</span></span>
          </a>
        </div>
      )}
    </div>
  );
}
