import { useLayoutEffect, useRef } from "react";

/**
 * Slides one indicator element under whichever child has data-active="true".
 * Writes styles straight to the DOM (no re-render) and follows resizes.
 * Returns [containerRef, indicatorRef].
 */
export function useIndicator(activeKey) {
  const container = useRef(null);
  const indicator = useRef(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const box = container.current;
    const bar = indicator.current;
    if (!box || !bar) return undefined;
    const place = () => {
      const el = box.querySelector('[data-active="true"]');
      if (!el) {
        bar.style.opacity = "0";
        return;
      }
      if (!placed.current) bar.style.transition = "none";
      bar.style.opacity = "1";
      bar.style.width = `${el.offsetWidth}px`;
      bar.style.height = `${el.offsetHeight}px`;
      bar.style.transform = `translate(${el.offsetLeft}px, ${el.offsetTop}px)`;
      if (!placed.current) {
        void bar.offsetWidth; // apply the first position without animating
        bar.style.transition = "";
        placed.current = true;
      }
    };
    place();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(place);
    ro.observe(box);
    return () => ro.disconnect();
  }, [activeKey]);

  return [container, indicator];
}
