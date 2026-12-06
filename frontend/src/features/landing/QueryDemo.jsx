import { useEffect, useState } from "react";
import { ArrowRight, Play } from "lucide-react";
import clsx from "clsx";

// Real examples: the split matches what the search API returned for each sentence.
const EXAMPLES = [
  { words: ["a", "repo", "that", "tracks", "my", "activity"], keep: ["tracks", "activity"], query: "tracks activity" },
  { words: ["website", "where", "i", "can", "split", "bills", "with", "friends"], keep: ["website", "split", "bills", "friends"], query: "website split bills friends" },
  { words: ["something", "that", "helps", "me", "remember", "birthdays"], keep: ["remember", "birthdays"], query: "remember birthdays" },
];
const STEP_MS = 1300;

/** Plays the three stages of a search: your sentence, filler removed, the query sent to GitHub. */
export default function QueryDemo({ onTry }) {
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState(0);
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (reduced) return undefined;
    const id = setTimeout(() => {
      if (stage < 3) setStage(stage + 1);
      else {
        setStage(0);
        setIndex((index + 1) % EXAMPLES.length);
      }
    }, stage === 3 ? STEP_MS * 2 : STEP_MS);
    return () => clearTimeout(id);
  }, [stage, index, reduced]);

  const ex = EXAMPLES[index];
  const shown = reduced ? 3 : stage;
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-xl shadow-black/20">
      <div className="flex items-center gap-1.5 border-b border-border px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-danger/70" /><span className="size-2.5 rounded-full bg-warning/70" /><span className="size-2.5 rounded-full bg-success/70" />
        <span className="ml-3 font-mono text-xs text-muted">how your search is read</span>
        <div className="ml-auto flex gap-1" role="tablist" aria-label="Examples">
          {EXAMPLES.map((e, i) => (
            <button key={e.query} type="button" role="tab" aria-selected={i === index} aria-label={`Example ${i + 1}`}
              onClick={() => { setIndex(i); setStage(0); }}
              className={clsx("h-1.5 rounded-full transition-all duration-300", i === index ? "w-6 bg-accent" : "w-1.5 bg-border hover:bg-muted")} />
          ))}
        </div>
      </div>
      <div key={index} className="space-y-5 p-5 sm:p-6">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">1 · You type</p>
          <p className="flex flex-wrap gap-x-1.5 gap-y-1 text-lg">
            {ex.words.map((w, i) => {
              const kept = ex.keep.includes(w);
              return (
                <span
                  key={i}
                  style={{ animationDelay: `${i * 60}ms` }}
                  className={clsx(
                    "animate-rise rounded px-1 transition-all duration-500",
                    shown >= 1 && !kept && "text-muted/50 line-through decoration-danger/60",
                    shown >= 1 && kept && "bg-accent/15 text-accent"
                  )}
                >
                  {w}
                </span>
              );
            })}
          </p>
        </div>
        <div className={clsx("transition-all duration-500", shown >= 2 ? "opacity-100" : "translate-y-1 opacity-0")}>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">2 · Filler is skipped, word forms added</p>
          <p className="font-mono text-sm text-muted">
            {ex.keep.map((k) => <span key={k} className="mr-2 inline-block rounded-md border border-border bg-bg px-1.5 py-0.5 text-text">{k}</span>)}
          </p>
        </div>
        <div className={clsx("flex flex-wrap items-center gap-3 transition-all duration-500", shown >= 3 ? "opacity-100" : "translate-y-1 opacity-0")}>
          <div className="min-w-0 flex-1">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">3 · Sent to GitHub, best matches ranked first</p>
            <code className="block truncate rounded-md bg-bg px-3 py-2 font-mono text-sm text-success">q={ex.query}</code>
          </div>
          <button type="button" onClick={() => onTry(ex.words.join(" "))}
            className="press inline-flex items-center gap-1.5 self-end rounded-md border border-border bg-surface-2 px-3 py-2 text-sm font-medium hover:border-accent hover:text-accent">
            <Play aria-hidden className="size-3.5" /> Run it <ArrowRight aria-hidden className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
