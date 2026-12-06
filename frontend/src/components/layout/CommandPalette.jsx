import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, Bookmark, BookOpen, Clock, Compass, CornerDownLeft, Eye, FolderOpen, GitCompare, History,
  Home, Info, Keyboard, LayoutDashboard, Moon, Hash, Search, Settings, Sprout, Sun, Bell,
} from "lucide-react";
import clsx from "clsx";
import { useAuth } from "../../features/auth/authContext";
import { useBookmarks } from "../../features/bookmarks/useBookmarks";
import { readLocalHistory } from "../../features/search/searchHistoryStore";
import { useRecentRepos } from "../../features/repository/recentRepos";
import { setTheme } from "../../lib/theme";

const PAGES = [
  { label: "Home", path: "/", icon: Home },
  { label: "Search", path: "/search", icon: Search },
  { label: "Explore rising repositories", path: "/explore", icon: Compass },
  { label: "Contribute: good first issues", path: "/contribute", icon: Sprout },
  { label: "Browse topics", path: "/topics", icon: Hash },
  { label: "Compare repositories", path: "/compare", icon: GitCompare },
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard, auth: true },
  { label: "Saved repositories", path: "/bookmarks", icon: Bookmark, auth: true },
  { label: "Collections", path: "/collections", icon: FolderOpen, auth: true },
  { label: "Following and saved searches", path: "/following", icon: Bell, auth: true },
  { label: "History", path: "/history", icon: History, auth: true },
  { label: "Settings", path: "/settings", icon: Settings, auth: true },
  { label: "About", path: "/about", icon: Info },
  { label: "FAQ", path: "/faq", icon: BookOpen },
  { label: "Keyboard shortcuts", path: "/shortcuts", icon: Keyboard },
];
const REPO = /^([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9._-]{1,100})$/;

/** Subsequence match: every typed character appears in order. Lower score = better. */
function fuzzy(text, needle) {
  if (!needle) return 0;
  const t = text.toLowerCase();
  const n = needle.toLowerCase();
  const direct = t.indexOf(n);
  if (direct >= 0) return direct;
  let pos = -1;
  let gaps = 0;
  for (const ch of n) {
    const next = t.indexOf(ch, pos + 1);
    if (next < 0) return null;
    gaps += next - pos - 1;
    pos = next;
  }
  return 100 + gaps;
}

export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const bookmarks = useBookmarks();
  const recentRepos = useRecentRepos();

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement;
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(id);
      document.body.style.overflow = "";
      if (prev instanceof HTMLElement) prev.focus();
    };
  }, [open]);

  const groups = useMemo(() => {
    const q = query.trim();
    const go = (path) => () => navigate(path);
    const out = [];
    const actions = [];
    if (q) {
      actions.push({ id: "search", label: `Search GitHub for “${q}”`, icon: Search, run: go(`/search?q=${encodeURIComponent(q)}`) });
      const m = q.match(REPO);
      if (m) actions.unshift({ id: "open", label: `Open ${m[1]}/${m[2]}`, icon: ArrowRight, run: go(`/repo/${m[1]}/${m[2]}`) });
    }
    const themeItems = [
      { id: "t-dark", label: "Switch to dark theme", icon: Moon, run: () => setTheme("dark") },
      { id: "t-light", label: "Switch to light theme", icon: Sun, run: () => setTheme("light") },
    ];
    const rank = (items) =>
      items
        .map((it) => ({ it, s: fuzzy(it.label, q) }))
        .filter((x) => x.s !== null)
        .sort((a, b) => a.s - b.s)
        .map((x) => x.it);

    if (actions.length) out.push({ title: "Actions", items: actions });
    const pages = rank(
      PAGES.filter((p) => !p.auth || user).map((p) => ({ id: p.path, label: p.label, icon: p.icon, hint: p.path, run: go(p.path) }))
    );
    if (pages.length) out.push({ title: "Go to", items: q ? pages : pages.slice(0, 6) });
    const recent = rank(
      readLocalHistory()
        .slice(0, 20)
        .map((h) => ({ id: `h-${h.query}`, label: h.query, icon: Clock, run: go(`/search?q=${encodeURIComponent(h.query)}`) }))
    ).slice(0, 5);
    if (recent.length) out.push({ title: "Recent searches", items: recent });
    const viewed = rank(
      recentRepos.map((r) => ({ id: `v-${r.full_name}`, label: r.full_name, icon: Eye, hint: r.language, run: go(`/repo/${r.full_name}`) }))
    ).slice(0, q ? 5 : 3);
    if (viewed.length) out.push({ title: "Recently viewed", items: viewed });
    if (user && q) {
      const saved = rank(
        (bookmarks.data?.items ?? []).map((b) => ({
          id: `b-${b.id}`,
          label: b.repository_full_name,
          icon: Bookmark,
          hint: b.primary_language,
          run: go(`/repo/${b.repository_full_name}`),
        }))
      ).slice(0, 5);
      if (saved.length) out.push({ title: "Saved", items: saved });
    }
    const themes = rank(themeItems);
    if (q && themes.length) out.push({ title: "Theme", items: themes });
    return out;
  }, [query, user, bookmarks.data, recentRepos, navigate]);

  const flat = groups.flatMap((g) => g.items);
  const current = Math.min(active, Math.max(0, flat.length - 1));

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [current]);

  if (!open) return null;

  function choose(item) {
    onClose();
    setQuery("");
    setActive(0);
    item.run();
  }

  function onKeyDown(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((current + 1) % Math.max(1, flat.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((current - 1 + flat.length) % Math.max(1, flat.length));
    } else if (e.key === "Enter" && flat[current]) {
      e.preventDefault();
      choose(flat[current]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  }

  let index = -1;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]" role="presentation">
      <div className="absolute inset-0 animate-fade bg-black/50 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="relative w-full max-w-xl animate-pop overflow-hidden rounded-xl border border-border bg-bg shadow-2xl shadow-black/40"
      >
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search aria-hidden className="size-4 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search, jump to a page, or type owner/repo…"
            className="h-13 min-w-0 flex-1 bg-transparent text-base text-text placeholder:text-muted/70 focus:outline-none"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmdk-list"
            aria-activedescendant={flat[current] ? `cmdk-${flat[current].id}` : undefined}
          />
          <kbd className="rounded border border-border px-1.5 font-mono text-[11px] text-muted">Esc</kbd>
        </div>
        <ul ref={listRef} id="cmdk-list" role="listbox" className="max-h-[min(60vh,420px)] overflow-y-auto p-2">
          {flat.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted">Nothing matches “{query}”.</li>}
          {groups.map((g) => (
            <li key={g.title} role="presentation">
              <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{g.title}</p>
              <ul role="presentation">
                {g.items.map((item) => {
                  index += 1;
                  const i = index;
                  const Icon = item.icon;
                  return (
                    <li
                      key={item.id}
                      id={`cmdk-${item.id}`}
                      role="option"
                      aria-selected={i === current}
                      onMouseMove={() => i !== current && setActive(i)}
                      onClick={() => choose(item)}
                      className={clsx(
                        "flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm",
                        i === current ? "bg-accent/12 text-text" : "text-text/90"
                      )}
                    >
                      <Icon aria-hidden className={clsx("size-4 shrink-0", i === current ? "text-accent" : "text-muted")} />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.hint && <span className="font-mono text-xs text-muted">{item.hint}</span>}
                      {i === current && <CornerDownLeft aria-hidden className="size-3.5 text-muted" />}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-4 border-t border-border bg-surface px-4 py-2 text-[11px] text-muted">
          <span><kbd className="font-mono">↑↓</kbd> move</span>
          <span><kbd className="font-mono">↵</kbd> open</span>
          <span className="ml-auto">Tip: type <span className="font-mono text-text">owner/repo</span> to jump straight to it</span>
        </div>
      </div>
    </div>
  );
}
