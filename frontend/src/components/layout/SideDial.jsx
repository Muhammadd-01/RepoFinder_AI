import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Bell, Bookmark, Command, Compass, FolderOpen, GitCompare, Hash, History, Home, LayoutDashboard,
  LogOut, Search, Settings, Sprout,
} from "lucide-react";
import clsx from "clsx";
import Button from "../ui/Button";
import ThemeToggle from "./ThemeToggle";
import { useCompareList } from "../../features/compare/compareStore";

// Main pages. `w` is the width of the item once the dial has become the top bar.
const ARC = [
  { to: "/", label: "Home", w: 80, icon: Home },
  { to: "/search", label: "Search", w: 86, icon: Search },
  { to: "/explore", label: "Explore", w: 90, icon: Compass },
  { to: "/contribute", label: "Contribute", w: 108, icon: Sprout },
  { to: "/topics", label: "Topics", w: 84, icon: Hash },
  { to: "/compare", label: "Compare", w: 96, icon: GitCompare, badge: "compare" },
  { to: "/dashboard", label: "Dashboard", w: 110, icon: LayoutDashboard, auth: true },
];
const LIBRARY = [
  { to: "/bookmarks", label: "Saved", icon: Bookmark },
  { to: "/collections", label: "Collections", icon: FolderOpen },
  { to: "/following", label: "Following", icon: Bell },
  { to: "/history", label: "History", icon: History },
  { to: "/settings", label: "Settings", icon: Settings },
];

// Geometry: a full round gauge in a SIZE x SIZE box. Angles are clockwise degrees
// from 3 o'clock, so the scale runs 270 degrees and leaves a gap at the bottom
// for the readout, like a motorcycle speedometer.
const SIZE = 204;
const BAR_KEYS_LEFT = 62; // where the first item starts in the top bar, after the logo
const C = SIZE / 2;
const R_SCALE = 88;
const R_ITEM = 64;
const START = 135;
const END = 405;
const PARKED = 120; // below zero: the current page is not on the dial
const TICKS = Array.from({ length: 37 }, (_, i) => START + ((END - START) * i) / 36);
const pt = (deg, r) => {
  const a = (deg * Math.PI) / 180;
  return [C + Math.cos(a) * r, C + Math.sin(a) * r];
};
const matches = (to, pathname) => (to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`));
// Scale colour by position: green, then blue, then orange near the red line.
const zone = (t) => (t < 0.4 ? "var(--color-primary-hover)" : t < 0.75 ? "var(--color-accent)" : "var(--color-nav-active)");

/** Leans the dial towards the cursor, wherever it is on the page. */
function useCursorTilt(ref) {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return undefined;
    let frame = 0;
    const onMove = (e) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = ref.current;
        if (!el) return;
        const x = e.clientX / window.innerWidth - 1; // the dial sits at the right edge
        const y = e.clientY / window.innerHeight - 0.5;
        el.style.setProperty("--dial-ry", `${(x * 24).toFixed(1)}deg`);
        el.style.setProperty("--dial-rx", `${(-y * 26).toFixed(1)}deg`);
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, [ref]);
}

/**
 * The site navigation on large screens. On the home page it is a motorcycle
 * speedometer on the right: the needle rests on the current page and swings to
 * whichever item is hovered. On every other page the same elements fly up and
 * unroll into a curved bar at the top. One set of DOM nodes serves both shapes,
 * so CSS transitions do the morphing.
 */
export default function SideDial({ user, onSignOut, onOpenPalette }) {
  const { pathname } = useLocation();
  const compareCount = useCompareList().length;
  const dialRef = useRef(null);
  const [started, setStarted] = useState(false); // false = needle at zero, before the ignition sweep
  const [hovered, setHovered] = useState(null);
  const [menuAt, setMenuAt] = useState(null); // account popover, remembered per path
  const menuOpen = menuAt === pathname;
  const bar = pathname !== "/";
  useCursorTilt(dialRef);

  const items = ARC.filter((i) => !i.auth || user);
  const angleOf = (i) => START + ((END - START) * i) / (items.length - 1);
  const activeIndex = items.findIndex((it) => matches(it.to, pathname));
  const barLeft = (i) => BAR_KEYS_LEFT + items.slice(0, i).reduce((sum, it) => sum + it.w, 0);
  const hoverIndex = items.findIndex((it) => it.to === hovered);
  const shown = hoverIndex >= 0 ? hoverIndex : activeIndex;
  const target = shown >= 0 ? angleOf(shown) : PARKED;
  // Ignition: the needle swings to full scale once, then settles on the page.
  const angle = started ? target : END;
  const readout =
    items[shown]?.label ?? LIBRARY.find((l) => matches(l.to, pathname))?.label ?? (pathname.startsWith("/repo") ? "Repository" : "RepoFinder");

  useEffect(() => {
    const t = setTimeout(() => setStarted(true), 650);
    return () => clearTimeout(t);
  }, []);

  // Close the account popover on outside click / Escape.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onDown = (e) => !e.target.closest?.("[data-dial-account]") && setMenuAt(null);
    const onEsc = (e) => e.key === "Escape" && setMenuAt(null);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, [menuOpen]);

  const name = (user?.user_metadata?.full_name || user?.email || "?").trim().charAt(0).toUpperCase();

  return (
    <aside aria-label="Site navigation" className={clsx("nav-morph hidden lg:block", bar && "nav-bar")}>
      <nav ref={dialRef} aria-label="Main" className="dial-3d">
        <div aria-hidden className="dial-rim" />
        <div aria-hidden className="dial-face" />

        <svg aria-hidden viewBox={`0 0 ${SIZE} ${SIZE}`} className="dial-scale dial-only">
          {TICKS.map((a, i) => {
            const major = i % 6 === 0;
            const [x1, y1] = pt(a, R_SCALE);
            const [x2, y2] = pt(a, R_SCALE - (major ? 8 : 5));
            const lit = a <= angle + 0.1;
            return (
              <line
                key={a} x1={x1} y1={y1} x2={x2} y2={y2} strokeLinecap="round" strokeWidth={major ? 3 : 2}
                style={{
                  stroke: lit ? zone(i / 36) : "var(--color-border)",
                  filter: lit ? `drop-shadow(0 0 3px ${zone(i / 36)})` : "none",
                  transition: `stroke 200ms ${i * 8}ms`,
                }}
              />
            );
          })}
        </svg>

        <div aria-hidden className="dial-needle dial-only" style={{ left: C, top: C, width: R_SCALE - 8, transform: `translateZ(14px) rotate(${angle}deg)` }} />

        {items.map((it, i) => {
          const [x, y] = pt(angleOf(i), R_ITEM);
          const Icon = it.icon;
          const active = i === activeIndex;
          return (
            <Link
              key={it.to}
              to={it.to}
              aria-label={it.badge && compareCount > 0 ? `${it.label}, ${compareCount} selected` : it.label}
              aria-current={active ? "page" : undefined}
              onMouseEnter={() => setHovered(it.to)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(it.to)}
              onBlur={() => setHovered(null)}
              style={bar ? { left: barLeft(i), top: 11, width: it.w - 4 } : { left: x - 18, top: y - 18, width: 36 }}
              className={clsx("dial-key", active && "dial-key-active")}
            >
              <Icon aria-hidden className="size-4 shrink-0" />
              <span aria-hidden className="dial-key-label">{it.label}</span>
              {it.badge && compareCount > 0 && (
                <span aria-hidden className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-on-primary">{compareCount}</span>
              )}
            </Link>
          );
        })}

        {/* In the bar the needle becomes a glow that slides under the current item. */}
        <div
          aria-hidden
          className="bar-glow"
          style={{ left: shown >= 0 ? barLeft(shown) + 18 : BAR_KEYS_LEFT, width: shown >= 0 ? items[shown].w - 40 : 0, opacity: bar && shown >= 0 ? 1 : 0 }}
        />

        <div aria-hidden className="dial-hub">
          <img src="/favicon.svg" alt="" className="size-6" />
        </div>
        <div aria-hidden className="dial-readout dial-only">
          {readout}
        </div>
      </nav>

      {/* Search, theme and account: under the dial, or at the right end of the bar. */}
      <div key={bar ? "bar" : "dial"} className="nav-controls">
        <button
          type="button"
          onClick={onOpenPalette}
          aria-label="Search or jump to (Ctrl K)"
          title="Search or jump to (Ctrl K)"
          className="group flex size-10 items-center justify-center rounded-full border border-border bg-bg text-muted shadow-md transition-colors hover:border-accent hover:text-accent"
        >
          <Command aria-hidden className="size-4 transition-transform group-hover:scale-110" />
        </button>

        <ThemeToggle />

        <div className="relative" data-dial-account>
          {user ? (
            <>
              <button
                type="button"
                onClick={() => setMenuAt((p) => (p === pathname ? null : pathname))}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Account menu"
                className="flex size-10 items-center justify-center rounded-full border border-border bg-bg shadow-md transition-colors hover:border-accent"
              >
                <span className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-xs font-bold text-white">{name}</span>
              </button>
              {menuOpen && (
                <div role="menu" className="absolute right-0 top-12 w-52 origin-top-right animate-pop rounded-2xl border border-border bg-bg p-1.5 shadow-2xl shadow-black/40">
                  {LIBRARY.map(({ to, label, icon: Icon }) => (
                    <Link key={to} to={to} role="menuitem" onClick={() => setMenuAt(null)} className="flex items-center gap-2.5 rounded-full px-3 py-2 text-sm hover:bg-surface-2">
                      <Icon aria-hidden className="size-4 text-muted" /> {label}
                    </Link>
                  ))}
                  <button type="button" role="menuitem" onClick={onSignOut} className="mt-1 flex w-full items-center gap-2.5 rounded-full border-t border-border-muted px-3 py-2 text-sm text-danger hover:bg-danger/10">
                    <LogOut aria-hidden className="size-4" /> Sign out
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Button as={Link} to="/login" variant="secondary" size="nav">Sign in</Button>
              <Button as={Link} to="/signup" size="nav">Sign up</Button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
