import ContentLayout from "./ContentLayout";
import { GO_TO } from "../../lib/shortcuts";

const Kbd = ({ children }) => (
  <kbd className="inline-flex min-w-6 items-center justify-center rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-xs shadow-[inset_0_-1px_0_var(--color-border)]">
    {children}
  </kbd>
);

const GENERAL = [
  [["Ctrl", "K"], "Open the command palette (⌘K on Mac)"],
  [["/"], "Focus the search box"],
  [["?"], "Show this list"],
  [["↑", "↓"], "Move through search suggestions"],
  [["Esc"], "Close suggestions or menus"],
  [["j", "k"], "Next / previous search result"],
  [["Enter"], "Open the focused result"],
];

export default function ShortcutsPage() {
  return (
    <ContentLayout title="Keyboard shortcuts" lead="Move around RepoFinder without the mouse. Shortcuts pause while you're typing in a field.">
      {[["General", GENERAL], ["Go to (press g, then the key)", Object.entries(GO_TO).map(([k, v]) => [["g", k], v.label])]].map(([title, rows]) => (
        <section key={title} className="mb-8">
          <h2 className="mb-3 font-semibold">{title}</h2>
          <dl className="divide-y divide-border rounded-md border border-border">
            {rows.map(([keys, label]) => (
              <div key={label} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <dt>{label}</dt>
                <dd className="flex gap-1">{keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </ContentLayout>
  );
}
