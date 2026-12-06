// One source of truth for keyboard shortcuts: used by the global handler and the /shortcuts page.
export const GO_TO = {
  h: { path: "/", label: "Home" },
  s: { path: "/search", label: "Search" },
  e: { path: "/explore", label: "Explore" },
  i: { path: "/contribute", label: "Contribute (good first issues)" },
  t: { path: "/topics", label: "Topics" },
  c: { path: "/compare", label: "Compare" },
  d: { path: "/dashboard", label: "Dashboard" },
  b: { path: "/bookmarks", label: "Saved repositories" },
  l: { path: "/collections", label: "Collections" },
  y: { path: "/history", label: "History" },
  f: { path: "/following", label: "Following" },
};

export function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}
