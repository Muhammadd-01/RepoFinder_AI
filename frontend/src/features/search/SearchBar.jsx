import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Clock, Search, X } from "lucide-react";
import clsx from "clsx";
import Button from "../../components/ui/Button";
import { readLocalHistory } from "./searchHistoryStore";

/**
 * Large search input. Suggestions come from your own past searches (filtered
 * locally as you type, no network requests). Searching happens on submit, not
 * per keystroke, to respect GitHub's 30-searches-per-minute limit.
 */
/** Remount with a new `key` to reset the text (e.g. when the URL query changes). */
export default function SearchBar({ initialValue = "", onSearch, autoFocus = false, size = "lg" }) {
  const [value, setValue] = useState(initialValue);
  const [debounced, setDebounced] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const wrapRef = useRef(null);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), 120);
    return () => clearTimeout(id);
  }, [value]);

  const suggestions = useMemo(() => {
    const needle = debounced.trim().toLowerCase();
    const seen = new Set();
    const pool = readLocalHistory().map((h) => h.query);
    return pool
      .filter((q) => {
        const key = q.toLowerCase();
        if (seen.has(key) || key === needle) return false;
        seen.add(key);
        return !needle || key.includes(needle);
      })
      .slice(0, 6);
    // `open` re-reads history when the box is reopened after a new search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, open]);

  useEffect(() => {
    const close = (e) => !wrapRef.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function submit(q) {
    const query = (q ?? value).trim();
    if (!query) return;
    setValue(query);
    setOpen(false);
    setActive(-1);
    onSearch(query);
  }

  function onKeyDown(e) {
    if (!open || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      submit(suggestions[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const big = size === "lg";
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="relative"
      ref={wrapRef}
    >
      <div className={clsx("flex items-center gap-2 rounded-md border border-border bg-bg pl-4 pr-1.5 shadow-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30", big ? "h-14" : "h-11")}>
        <Search aria-hidden className={clsx("shrink-0 text-muted", big ? "size-5" : "size-4")} />
        <input
          type="search"
          aria-label="Search GitHub repositories"
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          placeholder="Search anything: “laravel crm”, “a website that detects objects with a camera”…"
          autoFocus={autoFocus}
          maxLength={256}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className={clsx("min-w-0 flex-1 bg-transparent text-text placeholder:text-muted/70 focus:outline-none [&::-webkit-search-cancel-button]:hidden", big ? "text-base" : "text-sm")}
        />
        {value && (
          <button type="button" aria-label="Clear search" onClick={() => setValue("")} className="rounded p-1 text-muted hover:text-text">
            <X aria-hidden className="size-4" />
          </button>
        )}
        {!value && (
          <kbd aria-hidden className="mr-1 hidden rounded border border-border px-1.5 font-mono text-xs text-muted sm:inline" title="Press / to search">/</kbd>
        )}
        <Button type="submit" size={big ? "lg" : "md"} disabled={!value.trim()}>
          Search
        </Button>
      </div>
      {open && suggestions.length > 0 && (
        <ul id={listId} role="listbox" aria-label="Suggestions" className="absolute inset-x-0 z-30 mt-1.5 rounded-md border border-border bg-surface p-1 shadow-xl">
          {suggestions.map((s, i) => (
            <li
              key={s}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                submit(s);
              }}
              className={clsx("flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm", i === active ? "bg-surface-2" : "hover:bg-surface-2")}
            >
              <Clock aria-hidden className="size-3.5 text-muted" /> {s}
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
