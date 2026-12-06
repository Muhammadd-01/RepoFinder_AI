import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import clsx from "clsx";

const SHOW_AFTER = 480;
const R = 20;
const CIRC = 2 * Math.PI * R;

/** Round button in the bottom-right corner; the ring fills as you scroll down the page. */
export default function BackToTop() {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0);
        setVisible(window.scrollY > SHOW_AFTER);
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={clsx(
        "group fixed bottom-6 right-6 z-40 flex size-12 items-center justify-center rounded-full border border-border bg-bg/85 text-text shadow-lg shadow-black/25 backdrop-blur",
        "transition-[opacity,transform,border-color,box-shadow] duration-300 ease-[var(--ease-spring)] hover:border-accent hover:shadow-glow/30 hover:shadow-xl",
        visible ? "translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-4 scale-75 opacity-0"
      )}
    >
      <svg aria-hidden viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90">
        <circle cx="24" cy="24" r={R} fill="none" stroke="var(--color-border)" strokeWidth="2.5" />
        <circle
          cx="24" cy="24" r={R} fill="none" stroke="var(--color-accent)" strokeWidth="2.5" strokeLinecap="round"
          strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - progress)}
          style={{ transition: "stroke-dashoffset 120ms linear" }}
        />
      </svg>
      <ArrowUp aria-hidden className="relative size-5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:text-accent group-active:-translate-y-1.5" />
    </button>
  );
}
