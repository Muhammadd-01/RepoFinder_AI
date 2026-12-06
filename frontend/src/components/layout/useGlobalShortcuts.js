import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { GO_TO, isTypingTarget } from "../../lib/shortcuts";

/**
 * "/" focuses the page's search box (or opens Search), "?" opens the shortcut list,
 * and "g" followed by a letter jumps to a page. Ignored while typing in a field.
 */
export function useGlobalShortcuts() {
  const navigate = useNavigate();
  useEffect(() => {
    let pendingG = 0;
    function onKey(e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
      if (pendingG && Date.now() - pendingG < 1200) {
        pendingG = 0;
        const target = GO_TO[e.key.toLowerCase()];
        if (target) {
          e.preventDefault();
          navigate(target.path);
        }
        return;
      }
      if (e.key === "/") {
        const box = document.querySelector('input[type="search"][aria-label="Search GitHub repositories"]');
        e.preventDefault();
        if (box) box.focus();
        else navigate("/search");
      } else if (e.key === "?") {
        e.preventDefault();
        navigate("/shortcuts");
      } else if (e.key === "g") {
        pendingG = Date.now();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);
}
