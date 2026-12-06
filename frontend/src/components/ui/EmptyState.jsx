export default function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex animate-rise flex-col items-center gap-3 rounded-md border border-dashed border-border px-6 py-14 text-center">
      {Icon && (
        <span className="floaty flex size-14 items-center justify-center rounded-full border border-border bg-surface">
          <Icon aria-hidden className="size-7 text-muted" />
        </span>
      )}
      <h2 className="text-base font-medium">{title}</h2>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
      {action}
    </div>
  );
}
