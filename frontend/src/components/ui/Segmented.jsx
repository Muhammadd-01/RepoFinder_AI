import clsx from "clsx";
import { useIndicator } from "../../lib/useIndicator";

/** Segmented control (radio group); the white "thumb" slides to the chosen option. */
export default function Segmented({ label, value, options, onChange, size = "md" }) {
  const [box, thumb] = useIndicator(value);
  return (
    <div ref={box} role="radiogroup" aria-label={label} className="relative inline-flex rounded-full border border-border bg-surface-2 p-0.5">
      <span
        ref={thumb}
        aria-hidden
        className="absolute left-0 top-0 rounded-full border border-border bg-bg shadow-sm transition-[transform,width] duration-300 ease-[var(--ease-out-soft)]"
      />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            data-active={active}
            onClick={() => onChange(o.value)}
            className={clsx(
              "relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-transparent font-medium transition-colors duration-200",
              size === "sm" ? "h-6 px-2.5 text-xs" : "h-7 px-2 text-[13px] sm:px-3 sm:text-sm",
              active ? "text-text" : "text-muted hover:text-text"
            )}
          >
            {o.icon && <o.icon aria-hidden className={clsx("size-3.5 transition-colors", active && "text-accent")} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
