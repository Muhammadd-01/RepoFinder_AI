import { useEffect } from "react";
import { isTypingTarget } from "../../lib/shortcuts";

/**
 * j / k move between search results, focusing each card's title link so Enter opens it.
 */
export function useResultKeys() {
  useEffect(() => {
    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (key !== "j" && key !== "k") return;
      const links = [...document.querySelectorAll("[data-result] [data-result-link]")];
      if (links.length === 0) return;
      e.preventDefault();
      const current = links.findIndex((a) => a.closest("[data-result]")?.contains(document.activeElement));
      const next = current < 0 ? 0 : Math.min(links.length - 1, Math.max(0, current + (key === "j" ? 1 : -1)));
      links[next].focus({ preventScroll: true });
      links[next].closest("[data-result]")?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
