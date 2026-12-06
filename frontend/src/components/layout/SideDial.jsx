import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Bell, Bookmark, Command, Compass, FolderOpen, GitCompare, Hash, History, Home, LayoutDashboard,
  LogIn, LogOut, Search, Settings, Sprout,
} from "lucide-react";
import clsx from "clsx";
import ThemeToggle from "./ThemeToggle";
import { useCompareList } from "../../features/compare/compareStore";

// Nav items placed around the dial arc (the "scale" of the speedometer).
const ARC = [
  { to: "/", label: "Home", icon: Home },
  { to: "/search", label: "Search", icon: Search },
  { to: "/explore", label: "Explore", icon: Compass },
  { to: "/contribute", label: "Contribute", icon: Sprout },
  { to: "/topics", label: "Topics", icon: Hash },
  { to: "/compare", label: "Compare", icon: GitCompare, badge: "compare" },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, auth: true },
];
const LIBRARY = [
  { to: "/bookmarks", label: "Saved", icon: Bookmark },
  { to: "/collections", label: "Collections", icon: FolderOpen },
  { to: "/following", label: "Following", icon: Bell },
  { to: "/history", label: "History", icon: History },
  { to: "/settings", label: "Settings", icon: Settings },
];

// Geometry, in the dial's own 170 x 320 coordinate box.
const CX = 132;
const CY = 160;
const R_ITEM = 92; // distance of each item from the hub
const START = 108; // arc start angle (degrees)
const END = 252; // arc end angle
const rad = (d) => (d * Math.PI) / 180;
const pt = (a, r) => [CX + Math.cos(rad(a)) * r, CY + Math.sin(rad(a)) * r];

/**
 * An always-on circular navigation that looks and behaves like a motorcycle
 * speedometer: items sit along a 3D dial, and a needle sweeps to the active page.
 * Fixed to the right edge; the shell reserves a gutter so it never covers content.
 */
export default function SideDial({ user, onSignOut, onOpenPalette }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const compareCount = useCompareList().length;
  const needleRef = useRef(null);
  const [menuAt, setMenuAt] = useState(null); // account popover, remembered per path
  const menuOpen = menuAt === pathname;

  const items = ARC.filter((i) => !i.auth || user);
  const angleOf = (i) => (items.length === 1 ? 180 : START + ((END - START) * i) / (items.length - 1));
  const activeIndex = items.findIndex((it) => (it.to === "/" ? pathname === "/" : pathname.startsWith(it.to)));
  const needleAngle = activeIndex >= 0 ? angleOf(activeIndex) : 180;

  // Point the needle at the active page, sweeping there. On first mount it does a
  // dashboard-style self-test sweep from the start of the scale.
  useEffect(() => {
    const el = needleRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (el.dataset.inited) {
      el.style.transform = `rotate(${needleAngle}deg)`;
      return;
    }
    el.dataset.inited = "1";
    if (reduce) {
      el.style.transition = "none";
      el.style.transform = `rotate(${needleAngle}deg)`;
      return;
    }
    el.style.transition = "none";
    el.style.transform = `rotate(${START}deg)`;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        el.style.transition = "";
        el.style.transform = `rotate(${needleAngle}deg)`;
      })
    );
  }, [needleAngle]);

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

  // Tick marks along the scale.
  const ticks = Array.from({ length: 29 }, (_, i) => START + ((END - START) * i) / 28);
  const scalePts = ticks.map((a) => pt(a, 104).join(",")).join(" ");
  const activePts = ticks.filter((a) => a <= needleAngle + 0.1).map((a) => pt(a, 104).join(",")).join(" ");
  const name = (user?.user_metadata?.full_name || user?.email || "?").trim().charAt(0).toUpperCase();

  return (
    <aside aria-label="Navigation" className="fixed right-3 top-1/2 z-40 hidden -translate-y-1/2 lg:block">
      <div className="dial-3d relative" style={{ width: 170, height: 320 }}>
        {/* dial face */}
        <svg viewBox="0 0 170 320" className="pointer-events-none absolute inset-0 size-full overflow-visible">
          <defs>
            <radialGradient id="dialFace" cx="78%" cy="50%" r="70%">
              <stop offset="0%" stopColor="color-mix(in srgb, var(--color-surface-2) 92%, transparent)" />
              <stop offset="100%" stopColor="color-mix(in srgb, var(--color-bg) 92%, transparent)" />
            </radialGradient>
            <filter id="dialGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <circle cx={CX} cy={CY} r="128" fill="url(#dialFace)" stroke="var(--color-border)" strokeWidth="1.5" />
          <circle cx={CX} cy={CY} r="112" fill="none" stroke="var(--color-border-muted)" strokeWidth="1" opacity="0.7" />
          {/* full scale */}
          <polyline points={scalePts} fill="none" stroke="var(--color-border)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
          {/* lit portion up to the needle */}
          {activePts && (
            <polyline points={activePts} fill="none" stroke="var(--color-accent)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" filter="url(#dialGlow)" />
          )}
          {ticks.map((a, i) => {
            const [x1, y1] = pt(a, 100);
            const [x2, y2] = pt(a, i % 4 === 0 ? 88 : 94);
            return <line key={a} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--color-muted)" strokeWidth={i % 4 === 0 ? 1.6 : 0.8} opacity="0.5" />;
          })}
        </svg>

        {/* needle (rotates from the hub) */}
        <div
          className="pointer-events-none absolute"
          style={{ left: CX, top: CY, width: R_ITEM + 10, height: 0 }}
        >
          <div
            ref={needleRef}
            className="dial-needle origin-left"
            style={{ transform: `rotate(${needleAngle}deg)` }}
          >
            <span className="dial-needle-bar" />
            <span className="dial-needle-tip" />
          </div>
        </div>

        {/* item buttons on the arc */}
        {items.map((it, i) => {
          const [x, y] = pt(angleOf(i), R_ITEM);
          const Icon = it.icon;
          const active = i === activeIndex;
          const showBadge = it.badge === "compare" && compareCount > 0;
          return (
            <button
              key={it.to}
              type="button"
              onClick={() => navigate(it.to)}
              aria-label={it.label}
              aria-current={active ? "page" : undefined}
              style={{ left: x, top: y }}
              className={clsx(
                "group/dot absolute flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border shadow-md transition-[transform,background-color,border-color,color] duration-300",
                active
                  ? "scale-110 border-accent bg-accent text-on-accent shadow-glow/40"
                  : "border-border bg-bg text-muted hover:scale-110 hover:border-accent hover:text-accent"
              )}
            >
              <Icon aria-hidden className="size-4" />
              {showBadge && (
                <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-on-primary">{compareCount}</span>
              )}
              <span className="pointer-events-none absolute right-12 whitespace-nowrap rounded-full border border-border bg-bg px-2.5 py-1 text-xs font-medium text-text opacity-0 shadow-lg transition-opacity duration-200 group-hover/dot:opacity-100">
                {it.label}
              </span>
            </button>
          );
        })}

        {/* hub = logo, like the centre of a speedometer */}
        <Link
          to="/"
          aria-label="RepoFinder home"
          style={{ left: CX, top: CY }}
          className="group absolute flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-bg shadow-xl shadow-black/40"
        >
          <img src="/favicon.svg" alt="" className="logo-3d size-8" />
          <span aria-hidden className="absolute inset-0 rounded-full ring-1 ring-inset ring-accent/20" />
        </Link>
      </div>

      {/* controls under the dial: search, theme, account */}
      <div className="mt-2 flex flex-col items-center gap-2">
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
                <div role="menu" className="absolute bottom-0 right-12 w-52 origin-bottom-right animate-pop rounded-2xl border border-border bg-bg p-1.5 shadow-2xl shadow-black/40">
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
            <Link
              to="/login"
              aria-label="Sign in"
              title="Sign in"
              className="group flex size-10 items-center justify-center rounded-full border border-border bg-bg text-muted shadow-md transition-colors hover:border-accent hover:text-accent"
            >
              <LogIn aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}
