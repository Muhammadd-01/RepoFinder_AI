import { useRef } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, BookOpenCheck, ChevronDown, Compass, GraduationCap, HeartPulse, MessageSquareQuote, PackageSearch,
  Rocket, ScanSearch, Sprout, Users, Wand2, Wrench,
} from "lucide-react";
import { useParallax } from "../../lib/useSpotlight";

const MARQUEE = [
  "a habit tracker with streaks", "self-hosted password manager", "markdown notes app with sync", "rust web framework",
  "chrome extension to block distractions", "open-source figma alternative", "discord music bot", "python scraper for job listings",
  "react native expense tracker", "kubernetes dashboard", "flutter chat app", "static site generator in go",
];

/** Endless strip of real-sounding searches drifting sideways; click one to run it. */
export function SearchMarquee({ onTry }) {
  const row = (hidden) =>
    MARQUEE.map((q) => (
      <button key={q + hidden} type="button" tabIndex={hidden ? -1 : 0} aria-hidden={hidden || undefined} onClick={() => onTry(q)}
        className="press shrink-0 rounded-full border border-border bg-surface px-4 py-2 text-sm text-muted transition-[color,border-color] hover:border-accent hover:text-accent">
        “{q}”
      </button>
    ));
  return (
    <section data-no-reveal aria-label="Things people search for" className="marquee py-6">
      <div className="marquee-track">
        {row(false)}
        {row(true)}
      </div>
    </section>
  );
}

const STEPS = [
  { icon: Wand2, title: "Describe it", text: "Write what the project should do, the way you'd say it. A name or a keyword works too." },
  { icon: ScanSearch, title: "We keep what matters", text: "Filler like “a repo that” is dropped; word forms like track, tracker and tracking are matched." },
  { icon: Rocket, title: "Best matches first", text: "Repos that match every word lead, ranked by how widely used they are, with a category on each." },
];

export function HowItWorks() {
  return (
    <section data-no-reveal className="mx-auto max-w-6xl px-5 py-24">
      <div data-reveal className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-accent">How it works</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">From a sentence to the right repository in three steps</h2>
      </div>
      <ol className="relative mt-14 grid gap-6 md:grid-cols-3">
        <span aria-hidden className="absolute left-[16%] right-[16%] top-11 hidden h-px bg-gradient-to-r from-transparent via-accent/50 to-transparent md:block" />
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} data-reveal="flip" style={{ "--d": `${i * 160}ms` }} className="card-hover group relative rounded-2xl border border-border bg-surface p-6 text-center">
            <span className="pop-z relative mx-auto flex size-14 items-center justify-center rounded-2xl border border-accent/40 bg-bg shadow-lg shadow-glow/10 transition-transform duration-500 group-hover:rotate-[8deg]">
              <Icon aria-hidden className="size-6 text-accent" />
              <span className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-on-primary">{i + 1}</span>
            </span>
            <h3 className="mt-5 font-semibold">{title}</h3>
            <p className="mt-2 text-sm text-muted">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Three example panels stacked in 3D that turn with the cursor. Clearly labelled as an illustration. */
export function InsightShowcase() {
  const scene = useRef(null);
  useParallax(scene);
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <section data-no-reveal className="rounded-[3rem] border border-border bg-surface/60 lg:-mr-58 lg:pr-58">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-24 lg:grid-cols-2">
        <div data-reveal="left" className="space-y-5">
          <p className="font-mono text-xs uppercase tracking-widest text-accent">Understand before you clone</p>
          <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Every repository, explained from its own files</h2>
          <p className="text-muted">
            Open any result to see what it does, who it's for, how to install it, how healthy it is and what it depends on. Every statement points back to the README,
            a manifest or GitHub's own numbers.
          </p>
          <ul className="space-y-3 text-sm">
            {[
              [HeartPulse, "Health score with the reason behind every point"],
              [MessageSquareQuote, "Ask the README a question and get the exact passage"],
              [PackageSearch, "Spot deprecated and outdated dependencies"],
              [BookOpenCheck, "Install steps and tech stack, quoted from the repo"],
            ].map(([Icon, t]) => (
              <li key={t} className="flex items-center gap-3"><span className="flex size-8 items-center justify-center rounded-lg bg-accent/10"><Icon aria-hidden className="size-4 text-accent" /></span>{t}</li>
            ))}
          </ul>
        </div>

        <div ref={scene} data-reveal="right" className="scene relative h-[26rem]" aria-label="Illustration of the repository insights" role="img">
          <div className="scene-tilt relative size-full">
            <div className="depth chip-3d left-0 top-4 w-64 flex-col items-start gap-3 p-5" style={{ "--depth": 30 }}>
              <span className="text-[11px] uppercase tracking-wider text-muted">Health</span>
              <span className="flex items-center gap-4">
                <svg viewBox="0 0 80 80" className="size-20 -rotate-90" aria-hidden>
                  <circle cx="40" cy="40" r={R} fill="none" stroke="var(--color-border)" strokeWidth="7" />
                  <circle cx="40" cy="40" r={R} fill="none" stroke="var(--color-success)" strokeWidth="7" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * 0.08} />
                </svg>
                <span><span className="block text-3xl font-semibold">92</span><span className="text-xs text-success">Grade A</span></span>
              </span>
            </div>
            <div className="depth chip-3d right-0 top-24 w-72 flex-col items-start gap-2 p-5" style={{ "--depth": 70 }}>
              <span className="text-[11px] uppercase tracking-wider text-muted">Ask the README</span>
              <span className="rounded-lg bg-surface-2 px-3 py-2 text-xs">Does it support Docker?</span>
              <span className="rounded-lg border-l-2 border-accent bg-accent/10 px-3 py-2 text-xs">“Run <span className="font-mono">docker compose up</span> to start every service.” <span className="text-muted">— Installation</span></span>
            </div>
            <div className="depth chip-3d bottom-2 left-10 w-72 flex-col items-stretch gap-1.5 p-5" style={{ "--depth": 50 }}>
              <span className="text-[11px] uppercase tracking-wider text-muted">Dependencies</span>
              {[["react", "19.3.1", "ok"], ["request", "2.88.2", "deprecated"], ["lodash", "3.10.1", "2 majors behind"]].map(([n, v, s]) => (
                <span key={n} className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-mono">{n} <span className="text-muted">{v}</span></span>
                  <span className={s === "ok" ? "text-success" : "text-warning"}>{s}</span>
                </span>
              ))}
            </div>
            <span className="absolute bottom-0 right-0 text-[11px] text-muted">Illustration</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export function DiscoverPair() {
  const cards = [
    { to: "/explore", icon: Compass, kicker: "Explore", title: "See what's rising on GitHub", text: "Fast-growing new projects and popular ones still moving, by day, week, month or year.", side: "left" },
    { to: "/contribute", icon: Sprout, kicker: "Contribute", title: "Find your first open-source issue", text: "Unassigned good-first-issue and help-wanted issues, filtered by language and topic.", side: "right" },
  ];
  return (
    <section data-no-reveal className="mx-auto grid max-w-6xl gap-6 px-5 py-24 md:grid-cols-2">
      {cards.map(({ to, icon: Icon, kicker, title, text, side }) => (
        <Link key={to} to={to} data-reveal={side} className="card-hover group relative overflow-hidden rounded-2xl border border-border bg-surface p-8">
          <span aria-hidden className="absolute -right-16 -top-16 size-56 rounded-full bg-accent/10 blur-2xl transition-transform duration-700 group-hover:scale-125" />
          <Icon aria-hidden className="pop-z relative size-8 text-accent" />
          <p className="relative mt-6 font-mono text-xs uppercase tracking-widest text-accent">{kicker}</p>
          <h3 className="relative mt-2 text-2xl font-semibold tracking-tight">{title}</h3>
          <p className="relative mt-2 text-muted">{text}</p>
          <span className="relative mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-accent">
            Open {kicker} <ArrowRight aria-hidden className="icon-nudge size-4" />
          </span>
        </Link>
      ))}
    </section>
  );
}

const AUDIENCE = [
  { icon: GraduationCap, title: "Students", text: "Find example projects to learn from, see how they're built, and pick a first issue to contribute to." },
  { icon: Wrench, title: "Developers", text: "Find a library or tool by what it does, check its health and dependencies, and compare alternatives." },
  { icon: Users, title: "Teams", text: "Keep shared collections of approved tools and get told when the ones you rely on ship a release." },
];

export function Audience() {
  return (
    <section data-no-reveal className="mx-auto max-w-6xl px-5 pb-24">
      <div data-reveal className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-accent">Who it's for</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Built for anyone who looks for code</h2>
      </div>
      <ul className="mt-12 grid gap-6 md:grid-cols-3">
        {AUDIENCE.map(({ icon: Icon, title, text }, i) => (
          <li key={title} data-reveal="zoom" style={{ "--d": `${i * 140}ms` }} className="card-hover group rounded-2xl border border-border bg-surface p-6">
            <span className="pop-z flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-accent/25 to-transparent transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">
              <Icon aria-hidden className="size-5 text-accent" />
            </span>
            <h3 className="mt-4 font-semibold">{title}</h3>
            <p className="mt-2 text-sm text-muted">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const QA = [
  ["Is it free?", "Yes. Search, repository pages, Explore, Contribute and Compare are free and work without an account."],
  ["Does it use paid AI?", "No. Search and explanations are rule-based and quote the repository's own files. An AI summary is optional and off unless the site operator turns it on."],
  ["Why do I need an account to save or clone?", "Saving, collections, release follows and the Clone menu are tied to your account so they sync across devices."],
  ["Which repositories can I find?", "Any public repository GitHub's search can reach, matched on names, descriptions, topics and READMEs."],
];

export function MiniFaq() {
  return (
    <section data-no-reveal className="mx-auto max-w-3xl px-5 pb-24">
      <h2 data-reveal className="text-center text-3xl font-semibold tracking-tight">Questions</h2>
      <div className="mt-10 space-y-3">
        {QA.map(([q, a], i) => (
          <details key={q} data-reveal="flip" style={{ "--d": `${i * 90}ms` }} className="group rounded-xl border border-border bg-surface px-5 py-4 transition-colors open:border-accent/40">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown aria-hidden className="size-4 shrink-0 text-muted transition-transform duration-300 group-open:rotate-180" />
            </summary>
            <p className="mt-3 text-sm text-muted">{a}</p>
          </details>
        ))}
      </div>
      <p data-reveal className="mt-6 text-center text-sm"><Link to="/faq" className="link">All questions →</Link></p>
    </section>
  );
}

export function FinalCta({ signedIn }) {
  return (
    <section data-no-reveal className="mx-auto max-w-5xl px-5 pb-24">
      <div data-reveal="zoom" className="tilt relative overflow-hidden rounded-3xl border border-accent/30 bg-surface px-8 py-14 text-center">
        <div aria-hidden className="aurora opacity-70"><span /><span /><span /></div>
        <div className="relative">
          <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {signedIn ? "Pick up where you left off" : "Keep everything you find"}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted">
            {signedIn
              ? "Your saved repositories, collections, followed releases and saved searches are on your dashboard."
              : "A free account lets you save, clone, collect and follow repositories, and get told about new matches for your searches."}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {signedIn ? (
              <Link to="/dashboard" className="shine btn-3d press inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-on-primary">
                Open dashboard <ArrowRight aria-hidden className="size-4" />
              </Link>
            ) : (
              <>
                <Link to="/signup" className="shine btn-3d press inline-flex h-11 items-center rounded-lg bg-primary px-6 text-sm font-semibold text-on-primary">Create free account</Link>
                <Link to="/login" className="press inline-flex h-11 items-center rounded-lg border border-border bg-bg/70 px-6 text-sm font-medium backdrop-blur hover:border-accent">Sign in</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
