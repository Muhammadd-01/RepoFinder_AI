import { Link } from "react-router-dom";
import { BookOpenCheck, Database, Filter, Quote, Scale, ShieldCheck } from "lucide-react";
import ContentLayout from "./ContentLayout";

const PRINCIPLES = [
  { icon: Filter, title: "No forced filters", text: "Every word you type that isn't filler is searched. Filters are optional and never added for you." },
  { icon: Quote, title: "Facts with sources", text: "Explanations restate GitHub metadata and the README, and say where each fact came from." },
  { icon: BookOpenCheck, title: "Honest gaps", text: "If the README doesn't say who a project is for, we show “Not stated”, not a guess." },
  { icon: Scale, title: "Signals, not verdicts", text: "Activity data is shown as-is. Whether a project fits you is your call." },
  { icon: Database, title: "Your data stays yours", text: "Bookmarks and history are protected by row-level security: only your account can read them." },
  { icon: ShieldCheck, title: "No paid AI required", text: "The default engine is rule-based. A local or self-hosted model is optional." },
];

const STEPS = [
  ["You describe it", "A name, keywords, or a sentence like “a website to split bills with friends”."],
  ["We build the query", "Filler words are dropped. If strict matching finds little, the search widens in steps: README text, word forms (track → tracker, tracking), then any main term."],
  ["GitHub answers", "Results come straight from GitHub's search API, sorted how you choose."],
  ["You dig in", "Open any repo for its purpose, tech stack, install commands, folder layout and activity."],
];

export default function AboutPage() {
  return (
    <ContentLayout title="About RepoFinder" lead="A search engine for GitHub that understands plain descriptions, and explains what each repository is before you clone it.">
      <section data-reveal className="space-y-4">
        <h2 className="text-xl font-semibold">How search works</h2>
        <ol className="space-y-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="flex gap-4 rounded-md border border-border bg-surface p-4">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent/15 text-sm font-semibold text-accent">{i + 1}</span>
              <div><p className="font-semibold">{t}</p><p className="text-sm text-muted">{d}</p></div>
            </li>
          ))}
        </ol>
      </section>
      <section data-reveal className="mt-12 space-y-4">
        <h2 className="text-xl font-semibold">Principles</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {PRINCIPLES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-md border border-border p-4">
              <Icon aria-hidden className="mb-2 size-5 text-accent" />
              <p className="font-semibold">{title}</p>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section data-reveal="zoom" className="mt-12 rounded-md border border-border bg-surface p-6">
        <h2 className="font-semibold">Built on</h2>
        <p className="mt-1 text-sm text-muted">
          React, Vite and Tailwind CSS on the front end; FastAPI on Vercel Functions; Supabase for accounts and storage; the GitHub REST API for every result.
          RepoFinder is not affiliated with GitHub.
        </p>
        <p className="mt-4 text-sm">
          <Link to="/search" className="link">Start searching →</Link>
        </p>
      </section>
    </ContentLayout>
  );
}
