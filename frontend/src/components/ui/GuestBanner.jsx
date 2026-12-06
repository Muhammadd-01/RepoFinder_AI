import { Link } from "react-router-dom";
import { Bell, Bookmark, FolderPlus, GitBranch, Lock } from "lucide-react";

const PERKS = [
  [Bookmark, "Save"],
  [GitBranch, "Clone"],
  [FolderPlus, "Collect"],
  [Bell, "Follow releases"],
];

/** Shown to signed-out visitors where the save/clone actions would be. */
export default function GuestBanner({ next }) {
  const to = next ? `/login?next=${encodeURIComponent(next)}` : "/login";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-dashed border-accent/40 bg-accent/5 px-4 py-3 text-sm animate-rise">
      <span className="flex items-center gap-2 font-medium">
        <Lock aria-hidden className="size-4 text-accent" /> You're browsing as a guest
      </span>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted" aria-label="Available after signing in">
        {PERKS.map(([Icon, label]) => (
          <li key={label} className="inline-flex items-center gap-1"><Icon aria-hidden className="size-3.5" />{label}</li>
        ))}
      </ul>
      <span className="ml-auto flex items-center gap-3">
        <Link to={to} className="link-grow font-medium text-accent">Sign in</Link>
        <Link to="/signup" className="press rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover">Create free account</Link>
      </span>
    </div>
  );
}
