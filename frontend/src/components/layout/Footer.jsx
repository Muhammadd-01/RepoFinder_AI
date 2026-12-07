import { Link, useLocation } from "react-router-dom";
import clsx from "clsx";

const COLUMNS = [
  { title: "Product", links: [["Search", "/search"], ["Explore", "/explore"], ["Topics", "/topics"], ["Contribute", "/contribute"], ["Compare", "/compare"], ["Dashboard", "/dashboard"]] },
  { title: "Library", links: [["Saved", "/bookmarks"], ["Collections", "/collections"], ["Following", "/following"], ["History", "/history"], ["Settings", "/settings"]] },
  { title: "Help", links: [["About", "/about"], ["FAQ", "/faq"], ["Keyboard shortcuts", "/shortcuts"]] },
  { title: "Legal", links: [["Privacy", "/privacy"], ["Terms", "/terms"]] },
];

export default function Footer() {
  const { pathname } = useLocation();
  return (
    <footer className={clsx("mt-16 rounded-t-[2.5rem] border-t border-border bg-surface", pathname === "/" && "lg:-mr-58 lg:pr-58")}>
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="space-y-3">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <img src="/favicon.svg" alt="" className="size-7 transition-transform duration-500 hover:rotate-[-8deg]" /> RepoFinder
          </Link>
          <p className="max-w-xs text-sm text-muted">Find GitHub repositories by describing them, and understand them before you clone.</p>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title} data-reveal style={{ "--d": `${COLUMNS.indexOf(c) * 80}ms` }}>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">{c.title}</h2>
            <ul className="space-y-2 text-sm">
              {c.links.map(([label, to]) => (
                <li key={to}><Link to={to} className="inline-block text-muted transition-[color,transform] duration-200 hover:translate-x-1 hover:text-accent">{label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-border-muted">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-5 text-xs text-muted">
          <p>© {new Date().getFullYear()} RepoFinder. Not affiliated with GitHub. Data from the GitHub API.</p>
          <p>Press <kbd className="rounded border border-border px-1 font-mono">?</kbd> for keyboard shortcuts</p>
        </div>
      </div>
    </footer>
  );
}
