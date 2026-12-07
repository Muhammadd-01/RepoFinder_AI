import clsx from "clsx";
import { Loader2 } from "lucide-react";

// Buttons: solid green primary, neutral secondary, accent for links-as-buttons.
const variants = {
  primary:
    "shine btn-3d border border-black/10 bg-primary text-on-primary font-semibold hover:bg-primary-hover disabled:hover:bg-primary",
  secondary:
    "border border-border bg-surface-2 text-text shadow-sm hover:bg-border/60 hover:border-muted/60",
  accent: "border border-black/10 bg-accent text-on-accent shadow-sm hover:bg-accent-hover",
  danger: "border border-border bg-surface-2 text-danger hover:bg-danger hover:text-white hover:border-danger",
  dangerSolid: "border border-black/10 bg-danger-solid font-semibold text-white shadow-sm hover:brightness-110",
  ghost: "text-muted hover:bg-surface-2 hover:text-text",
};
const sizes = {
  sm: "h-7 px-2.5 text-xs gap-1.5",
  md: "h-8 px-3 text-sm gap-2",
  nav: "h-9 px-4 text-sm gap-2",
  lg: "h-10 px-4 text-sm gap-2",
};

export default function Button({
  as: Component = "button",
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  ...props
}) {
  const isButton = Component === "button";
  return (
    <Component
      className={clsx(
        "press inline-flex select-none items-center justify-center whitespace-nowrap rounded-full font-medium transition-[background-color,border-color,color,transform] duration-150",
        "disabled:cursor-not-allowed disabled:opacity-60",
        variants[variant],
        sizes[size],
        className
      )}
      disabled={isButton ? disabled || loading : undefined}
      aria-busy={loading || undefined}
      {...(isButton && !props.type ? { type: "button" } : {})}
      {...props}
    >
      {loading && <Loader2 aria-hidden className="size-4 animate-spin" />}
      {children}
    </Component>
  );
}
