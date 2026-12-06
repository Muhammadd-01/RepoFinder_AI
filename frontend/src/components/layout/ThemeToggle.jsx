import { Moon, Sun } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { setTheme, useTheme } from "../../lib/theme";
import { api } from "../../lib/apiClient";
import { useAuth } from "../../features/auth/authContext";

/**
 * Two-way switch between dark and light. The sun and moon roll across a small
 * track; the page then sweeps to the new theme (see index.css).
 */
export default function ThemeToggle({ className }) {
  const { resolved } = useTheme();
  const { user } = useAuth();
  const qc = useQueryClient();
  const dark = resolved === "dark";
  const next = dark ? "light" : "dark";

  function onClick(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    setTheme(next, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    if (user) {
      api("/users/me/settings", { method: "PATCH", auth: true, body: { theme: next } })
        .then(() => qc.invalidateQueries({ queryKey: ["me"] }))
        .catch(() => {});
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={onClick}
      aria-label={dark ? "Dark mode on. Switch to light mode" : "Light mode on. Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={clsx(
        "group relative flex h-8 w-14 shrink-0 items-center rounded-full border border-border bg-surface-2 p-0.5 transition-colors hover:border-accent/60",
        className
      )}
    >
      <Sun aria-hidden className="absolute left-2 size-3.5 text-muted/60" />
      <Moon aria-hidden className="absolute right-2 size-3.5 text-muted/60" />
      <span
        className={clsx(
          "relative z-10 flex size-6 items-center justify-center rounded-full bg-primary text-on-primary shadow-md shadow-glow/30 transition-transform duration-500 ease-[var(--ease-spring)]",
          dark ? "translate-x-6" : "translate-x-0"
        )}
      >
        {dark ? (
          <Moon key="moon" aria-hidden className="size-3.5 animate-icon-flip" />
        ) : (
          <Sun key="sun" aria-hidden className="size-3.5 animate-icon-flip" />
        )}
      </span>
    </button>
  );
}
