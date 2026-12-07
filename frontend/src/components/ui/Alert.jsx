import clsx from "clsx";
import { CheckCircle2, CircleAlert, Info, TriangleAlert } from "lucide-react";

// GitHub "flash" style: tinted background, colored border and icon, normal text color.
const tones = {
  error: { icon: CircleAlert, cls: "border-danger/40 bg-danger/10", iconCls: "text-danger" },
  success: { icon: CheckCircle2, cls: "border-success/40 bg-success/10", iconCls: "text-success" },
  warning: { icon: TriangleAlert, cls: "border-warning/40 bg-warning/10", iconCls: "text-warning" },
  info: { icon: Info, cls: "border-accent/40 bg-accent/10", iconCls: "text-accent" },
};

export default function Alert({ tone = "info", children, className }) {
  const { icon: Icon, cls, iconCls } = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={clsx("flex animate-pop gap-2.5 rounded-2xl border px-4 py-3 text-sm text-text", cls, className)}
    >
      <Icon aria-hidden className={clsx("mt-0.5 size-4 shrink-0", iconCls)} />
      <div>{children}</div>
    </div>
  );
}
