import { useEffect } from "react";
import { NavLink } from "react-router-dom";
import clsx from "clsx";

const PAGES = [
  { to: "/about", label: "About" },
  { to: "/faq", label: "FAQ" },
  { to: "/shortcuts", label: "Keyboard shortcuts" },
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
];

/** Shared layout for documentation-style pages: side navigation plus a readable column. */
export default function ContentLayout({ title, lead, updated, children }) {
  useEffect(() => {
    document.title = `${title} · RepoFinder AI`;
  }, [title]);
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 md:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="Site information" className="md:sticky md:top-20 md:self-start">
        <ul className="flex gap-1 overflow-x-auto md:flex-col">
          {PAGES.map((p) => (
            <li key={p.to}>
              <NavLink
                to={p.to}
                className={({ isActive }) =>
                  clsx(
                    "relative block whitespace-nowrap rounded-md px-3 py-1.5 text-sm",
                    isActive
                      ? "bg-surface-2 font-semibold text-text md:before:absolute md:before:-left-2 md:before:top-1.5 md:before:bottom-1.5 md:before:w-1 md:before:rounded-full md:before:bg-accent"
                      : "text-muted hover:bg-surface-2 hover:text-text"
                  )
                }
              >
                {p.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <article className="min-w-0 max-w-3xl">
        <header className="mb-8 border-b border-border pb-6">
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          {lead && <p className="mt-3 text-lg text-muted">{lead}</p>}
          {updated && <p className="mt-3 text-xs text-muted">Last updated {updated}</p>}
        </header>
        <div>{children}</div>
      </article>
    </div>
  );
}
