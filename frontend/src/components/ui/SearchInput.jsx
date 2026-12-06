import { Search } from "lucide-react";
export default function SearchInput({ value, onChange, label, placeholder }) {
  return (
    <div className="flex h-10 items-center gap-2 rounded-md border border-border bg-surface px-3 focus-within:border-accent">
      <Search aria-hidden className="size-4 text-muted" />
      <input type="search" aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)}
        className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none" />
    </div>
  );
}
