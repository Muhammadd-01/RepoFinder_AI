// Theme state shared by the header toggle, Settings and the command palette.
// The choice is stored in this browser; signed-in users also sync it to their settings.
import { useSyncExternalStore } from "react";

const KEY = "repofinder.theme";
export const THEMES = ["light", "dark", "system"];
const listeners = new Set();
const media = typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: light)") : null;

export function getTheme() {
  try {
    const t = localStorage.getItem(KEY);
    return THEMES.includes(t) ? t : "system";
  } catch {
    return "system";
  }
}

export const hasStoredTheme = () => {
  try {
    return THEMES.includes(localStorage.getItem(KEY));
  } catch {
    return false;
  }
};

export const resolveTheme = (t) => (t === "light" || (t === "system" && media?.matches) ? "light" : "dark");

function paint(theme) {
  const root = document.documentElement;
  const light = resolveTheme(theme) === "light";
  root.classList.toggle("light", light);
  root.classList.toggle("dark", !light);
  root.style.colorScheme = light ? "light" : "dark";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#f6f8fa" : "#010409");
}

/**
 * Switch theme. With `origin` (the click that asked for it) and browser support, the new
 * theme sweeps in diagonally (see index.css); otherwise it changes instantly.
 */
export function setTheme(theme, origin) {
  const changesLook = resolveTheme(theme) !== resolveTheme(getTheme());
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* private mode: theme still applies for this visit */
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (origin && changesLook && document.startViewTransition && !reduced) {
    const root = document.documentElement;
    root.style.setProperty("--vt-x", `${origin.x}px`);
    root.style.setProperty("--vt-y", `${origin.y}px`);
    root.dataset.themeTransition = "true";
    const t = document.startViewTransition(() => paint(theme));
    t.finished.finally(() => delete root.dataset.themeTransition);
  } else {
    paint(theme);
  }
  listeners.forEach((l) => l());
}

export function applyStoredTheme() {
  paint(getTheme());
}

media?.addEventListener("change", () => {
  if (getTheme() === "system") paint("system");
  listeners.forEach((l) => l());
});

export function useTheme() {
  const theme = useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    getTheme,
    () => "system"
  );
  return { theme, resolved: resolveTheme(theme) };
}
