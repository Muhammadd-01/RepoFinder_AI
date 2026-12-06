import { useEffect } from "react";

const MAX_TILT = 7; // degrees

/**
 * One pointer listener for the whole page. On the `.card-hover` / `.tilt` element
 * under the cursor it sets --mx/--my (spotlight position) and --rx/--ry (3D tilt
 * toward the cursor); the previous element is reset when the pointer leaves it.
 */
export function useSpotlight() {
  useEffect(() => {
    if (window.matchMedia("(hover: none)").matches) return undefined;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let current = null;

    function reset(el) {
      for (const v of ["--rx", "--ry"]) el.style.setProperty(v, "0deg");
      for (const v of ["--rxn", "--ryn"]) el.style.setProperty(v, "0");
    }

    function onMove(e) {
      const card = e.target instanceof Element ? e.target.closest(".card-hover, .tilt") : null;
      if (current && current !== card) reset(current);
      current = card;
      if (!card) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        card.style.setProperty("--mx", `${x}px`);
        card.style.setProperty("--my", `${y}px`);
        if (reduce || card.dataset.tilt === "off") return;
        // Smaller tilt for wide elements so long cards don't swing too far.
        const scale = Math.min(1, 420 / Math.max(r.width, 1));
        const ry = ((x / r.width) - 0.5) * 2 * MAX_TILT * scale;
        const rx = (0.5 - (y / r.height)) * 2 * MAX_TILT * scale;
        card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
        card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
        // Unitless copies drive the shadow offset (CSS can't divide an angle by an angle everywhere).
        card.style.setProperty("--ryn", ry.toFixed(2));
        card.style.setProperty("--rxn", rx.toFixed(2));
      });
    }
    function onLeaveWindow() {
      if (current) reset(current);
      current = null;
    }
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeaveWindow);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeaveWindow);
      cancelAnimationFrame(frame);
    };
  }, []);
}

/**
 * Cursor position over `ref`'s element as --px/--py in -1..1, for parallax scenes.
 * Eases back to the centre when the pointer leaves.
 */
export function useParallax(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(hover: none)").matches) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let frame = 0;
    const onMove = (e) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
        el.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(frame);
      el.style.setProperty("--px", "0");
      el.style.setProperty("--py", "0");
    };
    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
    };
  }, [ref]);
}
