import { useEffect } from "react";

/**
 * Elements with a `data-reveal` attribute animate in as they scroll toward the
 * middle of the screen, swinging up in 3D. One observer for the whole app; new
 * elements are picked up as pages change. Any <section> inside <main> that starts
 * below the fold gets the effect automatically (opt out with data-no-reveal).
 * Variants: data-reveal="up" (default) | "left" | "right" | "zoom" | "flip".
 */
export function useReveal(dep) {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-revealed");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -18% 0px", threshold: 0.05 }
    );
    const scan = () => {
      // Page sections below the fold reveal automatically; ones already on screen stay put.
      document.querySelectorAll("main section:not([data-reveal]):not([data-reveal-seen]):not([data-no-reveal])").forEach((el) => {
        el.dataset.revealSeen = "";
        if (!reduce && el.getBoundingClientRect().top > window.innerHeight * 0.92) el.dataset.reveal = "up";
      });
      document.querySelectorAll("[data-reveal]:not(.is-revealed)").forEach((el) => {
        if (reduce) el.classList.add("is-revealed");
        else io.observe(el);
      });
    };
    scan();
    let frame = 0;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(scan);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      mo.disconnect();
    };
  }, [dep]);
}
