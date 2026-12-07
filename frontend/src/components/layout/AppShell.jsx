import { Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useIsFetching } from "@tanstack/react-query";
import {
  Bell, Bookmark, ChevronDown, Compass, FolderOpen, GitCompare, History, LayoutDashboard, Loader2, LogOut,
  Hash, Menu, Search, Settings, Sprout, X,
} from "lucide-react";
import clsx from "clsx";
import { toast } from "sonner";
import Button from "../ui/Button";
import { useAuth } from "../../features/auth/authContext";
import ThemeSync from "./ThemeSync";
import ThemeToggle from "./ThemeToggle";
import CommandPalette from "./CommandPalette";
import Footer from "./Footer";
import { useGlobalShortcuts } from "./useGlobalShortcuts";
import { useSpotlight } from "../../lib/useSpotlight";
import { useReveal } from "../../lib/useReveal";
import BackToTop from "./BackToTop";
import ErrorBoundary from "../ui/ErrorBoundary";
import { confirm } from "../../lib/confirm";
import SideDial from "./SideDial";

const mainNav = [
  { to: "/search", label: "Search", icon: Search },
  { to: "/explore", label: "Explore", icon: Compass },
  { to: "/contribute", label: "Contribute", icon: Sprout },
  { to: "/topics", label: "Topics", icon: Hash },
  { to: "/compare", label: "Compare", icon: GitCompare },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, auth: true },
];
const libraryNav = [
  { to: "/bookmarks", label: "Saved repositories", icon: Bookmark },
  { to: "/collections", label: "Collections", icon: FolderOpen },
  { to: "/following", label: "Following", icon: Bell },
  { to: "/history", label: "History", icon: History },
  { to: "/settings", label: "Settings", icon: Settings },
];

function UserMenu({ user, onSignOut }) {
  const ref = useRef(null);
  const { pathname } = useLocation();
  // Remember which page the menu was opened on: navigating closes it.
  const [openAt, setOpenAt] = useState(null);
  const open = openAt === pathname;
  const setOpen = (value) => setOpenAt((prev) => ((typeof value === "function" ? value(prev === pathname) : value) ? pathname : null));
  const name = user.user_metadata?.full_name || user.email || "?";

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpenAt(null);
    const esc = (e) => e.key === "Escape" && setOpenAt(null);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-1 rounded-full p-0.5 pr-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-text"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-xs font-bold uppercase text-white">
          {name.trim().charAt(0)}
        </span>
        <ChevronDown aria-hidden className={clsx("size-3.5 transition-transform duration-200", open && "rotate-180")} />
        <span className="sr-only">Account menu</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-11 w-60 origin-top-right animate-pop rounded-lg border border-border bg-bg p-1.5 shadow-xl shadow-black/30">
          <div className="border-b border-border-muted px-2.5 pb-2.5 pt-1.5">
            <p className="text-xs text-muted">Signed in as</p>
            <p className="truncate text-sm font-semibold">{name}</p>
          </div>
          <div className="py-1">
            {libraryNav.map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} role="menuitem" className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm hover:bg-surface-2">
                <Icon aria-hidden className="size-4 text-muted" /> {label}
              </Link>
            ))}
          </div>
          <button type="button" role="menuitem" onClick={onSignOut} className="flex w-full items-center gap-2.5 rounded-md border-t border-border-muted px-2.5 py-2 text-sm text-danger hover:bg-danger/10">
            <LogOut aria-hidden className="size-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/** Thin bar along the bottom of its container while anything is loading. */
function LoadingBar() {
  const fetching = useIsFetching() > 0;
  return (
    <div aria-hidden className={clsx("pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden transition-opacity duration-300", fetching ? "opacity-100" : "opacity-0")}>
      <div className="h-full w-1/2 animate-progress rounded-full bg-gradient-to-r from-transparent via-accent to-transparent" />
    </div>
  );
}

export default function AppShell() {
  const { user, signOut, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpenAt, setMenuOpenAt] = useState(null);
  const menuOpen = menuOpenAt === location.pathname;
  const setMenuOpen = (fn) => setMenuOpenAt((prev) => (fn(prev === location.pathname) ? location.pathname : null));
  const [paletteOpen, setPaletteOpen] = useState(false);
  useGlobalShortcuts();
  useSpotlight();
  useReveal(location.pathname);

  // Start each new page at the top.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname]);

  // Ctrl/Cmd+K opens the command palette from anywhere, even inside a text field.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function handleSignOut() {
    if (!(await confirm({ tone: "info", title: "Sign out of RepoFinder?", text: "Your saved repositories stay in your account.", confirmLabel: "Sign out" }))) return;
    try {
      await signOut();
      navigate("/");
      toast.success("Signed out");
    } catch {
      toast.error("Couldn't sign out. Try again.");
    }
  }

  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  // Large screens reserve room for the navigation, so it never covers content: a right
  // gutter beside the dial on the home page, and space under the top bar elsewhere.
  const home = location.pathname === "/";
  return (
    <div className={clsx("flex min-h-dvh flex-col", home ? "lg:pr-58" : "lg:pt-22")}>
      <ThemeSync />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent">
        Skip to content
      </a>
      <header className="theme-fade sticky top-0 z-40 rounded-b-3xl border-b border-border lg:hidden bg-header/95 backdrop-blur supports-[backdrop-filter]:bg-header/85">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5">
          <Link to="/" className="group flex items-center gap-2 text-base font-semibold">
            <img src="/favicon.svg" alt="" className="logo-3d size-8" />
            RepoFinder
          </Link>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden h-8 w-56 items-center gap-2 rounded-full border border-border bg-bg/60 px-2.5 text-sm text-muted transition-colors hover:border-muted/60 hover:text-text md:flex"
            >
              <Search aria-hidden className="size-3.5" />
              Search or jump to…
              <kbd className="ml-auto rounded border border-border px-1 font-mono text-[11px]">{isMac ? "⌘" : "Ctrl"} K</kbd>
            </button>
            <button type="button" onClick={() => setPaletteOpen(true)} aria-label="Open command palette"
              className={clsx("size-8 items-center justify-center rounded-full border border-border bg-surface-2 text-muted md:hidden", user ? "flex" : "hidden")}>
              <Search aria-hidden className="size-4" />
            </button>
            <ThemeToggle />
            {!loading && !user && (
              <Button as={Link} to="/login" className="md:hidden">Sign in</Button>
            )}
            <div className="hidden items-center gap-2 md:flex">
              {!loading &&
                (user ? (
                  <UserMenu user={user} onSignOut={handleSignOut} />
                ) : (
                  <>
                    <Link to="/login" className="px-2 text-sm font-medium text-text transition-colors hover:text-accent">Sign in</Link>
                    <Button as={Link} to="/signup" variant="secondary">Sign up</Button>
                  </>
                ))}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X aria-hidden className="size-5 animate-icon-swap" /> : <Menu aria-hidden className="size-5" />}
            </Button>
          </div>
        </div>
        <LoadingBar />
        {menuOpen && (
          <nav id="mobile-nav" aria-label="Main" className="animate-pop space-y-1 border-t border-border px-5 py-3 lg:hidden">
            {[...mainNav, ...(user ? libraryNav : [])]
              .filter((i) => !i.auth || user)
              .map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className={({ isActive }) => clsx("flex items-center gap-2 rounded-md px-3 py-2 text-sm", isActive ? "bg-surface-2 font-semibold" : "text-muted hover:bg-surface-2 hover:text-text")}>
                  <Icon aria-hidden className="size-4" /> {label}
                </NavLink>
              ))}
            <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
              {user ? (
                <Button variant="secondary" className="col-span-2" onClick={handleSignOut}>Sign out</Button>
              ) : (
                <>
                  <Button as={Link} to="/login" variant="secondary">Sign in</Button>
                  <Button as={Link} to="/signup">Sign up</Button>
                </>
              )}
            </div>
          </nav>
        )}
      </header>

      {/* No header on large screens, so loading shows along the top of the window. */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 hidden h-0.5 lg:block">
        <LoadingBar />
      </div>

      <main id="main" className="flex-1">
        <Suspense
          fallback={
            <div className="flex min-h-[50dvh] items-center justify-center text-muted" role="status">
              <Loader2 aria-hidden className="size-5 animate-spin" />
              <span className="sr-only">Loading…</span>
            </div>
          }
        >
          {/* Keyed on the path so every page change plays a short enter animation. */}
          <div key={location.pathname} className="animate-page-in">
            <ErrorBoundary><Outlet /></ErrorBoundary>
          </div>
        </Suspense>
      </main>
      <Footer />
      <BackToTop />
      {!loading && <SideDial user={user} onSignOut={handleSignOut} onOpenPalette={() => setPaletteOpen(true)} />}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
