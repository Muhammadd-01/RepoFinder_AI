import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Bell, Bookmark, Compass, FolderOpen, GitCompare, Hash, History, Home, LayoutDashboard, LogOut,
  Navigation, Search, Settings, Sprout, X,
} from "lucide-react";
import clsx from "clsx";
import { useCompareList } from "../../features/compare/compareStore";

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/search", label: "Search", icon: Search },
  { to: "/explore", label: "Explore", icon: Compass },
  { to: "/contribute", label: "Contribute", icon: Sprout },
  { to: "/topics", label: "Topics", icon: Hash },
  { to: "/compare", label: "Compare", icon: GitCompare, badge: "compare" },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, auth: true },
  { to: "/bookmarks", label: "Saved", icon: Bookmark, auth: true },
  { to: "/collections", label: "Collections", icon: FolderOpen, auth: true },
  { to: "/following", label: "Following", icon: Bell, auth: true },
  { to: "/history", label: "History", icon: History, auth: true },
  { to: "/settings", label: "Settings", icon: Settings, auth: true },
];

const RADIUS = 104; // px from the hub centre to each item
const SPREAD = 150; // total degrees the items fan across, centred on due-left (180°)

/**
 * A round hub fixed to the right edge. Pressing it fans the navigation out in a
 * 3D arc to its left; each item is a circular button. Replaces the old top-bar
 * links on medium and larger screens. Escape or an outside click closes it.
 */
export default function RadialNav({ signedIn, onSignOut }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const compareCount = useCompareList().length;
  // Track the path the menu was opened on, so navigating to a new route closes it
  // without a setState-in-effect.
  const [openAt, setOpenAt] = useState(null);
  const open = openAt === pathname;
  const setOpen = (value) =>
    setOpenAt((prev) => ((typeof value === "function" ? value(prev === pathname) : value) ? pathname : null));
  const ref = useRef(null);

  const items = NAV.filter((i) => !i.auth || signedIn);
  const extras = signedIn ? [{ label: "Sign out", icon: LogOut, action: onSignOut, danger: true }] : [];
  const all = [...items, ...extras];

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpenAt(null);
    const onEsc = (e) => e.key === "Escape" && setOpenAt(null);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  const place = (i) => {
    const n = all.length;
    const start = 180 - SPREAD / 2;
    const a = ((n === 1 ? 180 : start + (SPREAD * i) / (n - 1)) * Math.PI) / 180;
    return { x: Math.cos(a) * RADIUS, y: Math.sin(a) * RADIUS };
  };

  const go = (item) => {
    setOpen(false);
    if (item.action) item.action();
    else navigate(item.to);
  };

  const isActive = (to) => to && (to === "/" ? pathname === "/" : pathname.startsWith(to));

  return (
    <div ref={ref} className="pointer-events-none fixed inset-y-0 right-0 z-40 hidden md:block">
      {/* dim backdrop while open */}
      <div
        aria-hidden
        onClick={() => setOpen(false)}
        className={clsx(
          "fixed inset-0 bg-black/40 backdrop-blur-[1px] transition-opacity duration-300",
          open ? "pointer-events-auto opacity-100" : "opacity-0"
        )}
      />

      <div className="pointer-events-auto absolute right-6 top-1/2 -translate-y-1/2" style={{ perspective: "900px" }}>
        <div className="relative" style={{ transformStyle: "preserve-3d" }}>
          {all.map((item, i) => {
            const { x, y } = place(i);
            const Icon = item.icon;
            const active = isActive(item.to);
            const showBadge = item.badge === "compare" && compareCount > 0;
            return (
              <div
                key={item.to || item.label}
                className="absolute left-0 top-0"
                style={{
                  transform: open
                    ? `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`
                    : "translate(-50%, -50%) scale(0.2)",
                  opacity: open ? 1 : 0,
                  transition: `transform 500ms var(--ease-spring) ${open ? i * 32 : (all.length - i) * 18}ms, opacity 300ms ${open ? i * 32 : 0}ms`,
                }}
              >
                <button
                  type="button"
                  tabIndex={open ? 0 : -1}
                  onClick={() => go(item)}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "group/item relative flex size-12 items-center justify-center rounded-full border shadow-lg shadow-black/30 transition-colors",
                    item.danger
                      ? "border-danger/40 bg-bg text-danger hover:bg-danger hover:text-white"
                      : active
                        ? "border-accent bg-accent text-on-accent"
                        : "border-border bg-bg text-muted hover:border-accent hover:text-accent"
                  )}
                >
                  <Icon aria-hidden className="size-5 transition-transform group-hover/item:scale-110" />
                  {showBadge && (
                    <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-on-primary">
                      {compareCount}
                    </span>
                  )}
                  {/* label flies out to the left on hover */}
                  <span className="pointer-events-none absolute right-14 whitespace-nowrap rounded-md border border-border bg-bg px-2 py-1 text-xs font-medium text-text opacity-0 shadow-md transition-opacity duration-200 group-hover/item:opacity-100">
                    {item.label}
                  </span>
                </button>
              </div>
            );
          })}

          {/* the hub */}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-haspopup="menu"
            aria-label={open ? "Close navigation" : "Open navigation"}
            className={clsx(
              "relative flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border text-on-primary shadow-xl shadow-black/40 transition-[transform,background-color] duration-300",
              "bg-primary hover:bg-primary-hover active:scale-95",
              open ? "rotate-[135deg] border-primary-border" : "border-primary-border"
            )}
          >
            <span aria-hidden className={clsx("absolute inset-0 rounded-full border-2 border-accent/50", open ? "animate-none" : "animate-ping-slow")} />
            {open ? <X aria-hidden className="size-6" /> : <Navigation aria-hidden className="size-6" />}
          </button>
        </div>
      </div>
    </div>
  );
}
