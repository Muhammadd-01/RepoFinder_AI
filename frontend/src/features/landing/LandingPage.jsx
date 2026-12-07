import { useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BadgeCheck, BellRing, BookOpen, GitCompare, HeartPulse, Layers, MessageSquareQuote, MessageSquareText, PackageSearch, Scale, Sparkles, Star, Tag,
} from "lucide-react";
import { useParallax } from "../../lib/useSpotlight";
import QueryDemo from "./QueryDemo";
import { Audience, DiscoverPair, FinalCta, HowItWorks, InsightShowcase, MiniFaq, SearchMarquee } from "./LandingSections";
import SearchBar from "../search/SearchBar";
import { useAuth } from "../auth/authContext";

const EXAMPLES = [
  "a repo that tracks my activity",
  "website to split bills with friends",
  "detect objects using a camera",
  "Laravel CRM",
  "React admin dashboard",
  "open-source alternative to Photoshop",
];

const INSIDE = [
  { icon: HeartPulse, title: "Health score", text: "A 0–100 score with the reason behind every point." },
  { icon: MessageSquareQuote, title: "Ask the README", text: "Ask a question, get the exact passage that answers it." },
  { icon: PackageSearch, title: "Dependency check", text: "Deprecated and outdated packages, from npm and PyPI." },
  { icon: BellRing, title: "Follow releases", text: "Know when a repository you rely on ships a new version." },
];

// Decorative chips floating around the hero at different depths. Positions are % of the hero.
const CHIPS = [
  { icon: Star, text: "24.3k stars", style: { left: "9%", top: "24%" }, depth: 60, fd: "0s" },
  { icon: HeartPulse, text: "Health A · 98", style: { right: "9%", top: "20%" }, depth: 80, fd: "-1.2s" },
  { icon: BadgeCheck, text: "Exact match", style: { left: "10%", bottom: "24%" }, depth: 45, fd: "-2.4s" },
  { icon: Tag, text: "v2.4.0 released", style: { right: "9%", bottom: "28%" }, depth: 70, fd: "-0.6s" },
  { icon: Scale, text: "MIT license", style: { left: "18%", top: "8%" }, depth: 30, fd: "-3s" },
  { icon: Sparkles, text: "AI & ML", style: { right: "20%", top: "6%" }, depth: 35, fd: "-1.8s" },
];

const FEATURES = [
  { icon: MessageSquareText, title: "Search by description", text: "Type what it should do, like you'd say it. Filler words are skipped and word forms matched." },
  { icon: BookOpen, title: "Understand any repo", text: "Purpose, tech stack, install steps and structure, quoted from the repo itself." },
  { icon: GitCompare, title: "Compare side by side", text: "Stars, activity, licenses and languages for up to three repositories." },
  { icon: Layers, title: "Save and organize", text: "Bookmarks, notes and collections synced to your account." },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const search = (q) => navigate(`/search?q=${encodeURIComponent(q)}`);
  const hero = useRef(null);
  useParallax(hero);

  return (
    <div>
      <section ref={hero} data-no-reveal className="scene relative overflow-hidden rounded-b-[3rem] border-b border-border lg:-mr-58 lg:pr-58">
        <div aria-hidden className="aurora"><span /><span /><span /></div>
        <div aria-hidden className="dot-grid" />
        <div aria-hidden className="scene-tilt pointer-events-none absolute inset-y-0 left-0 right-58 hidden lg:block">
          {CHIPS.map(({ icon: Icon, text, style, depth, fd }) => (
            <span key={text} className="chip-3d depth animate-fade" style={{ ...style, "--depth": depth }}>
              <span className="chip-inner" style={{ "--fd": fd }}><Icon className="size-3.5 text-accent" />{text}</span>
            </span>
          ))}
        </div>
        <div className="relative mx-auto flex min-h-[calc(100dvh-4rem)] max-w-3xl flex-col justify-center gap-8 px-5 pb-20 pt-16">
          <header className="depth space-y-5 text-center" style={{ "--depth": 12 }}>
            <p className="floaty mx-auto inline-flex animate-pop items-center gap-2 rounded-full border border-border bg-bg/70 px-3 py-1 text-xs text-muted backdrop-blur">
              <span className="relative flex size-2" aria-hidden>
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-accent" />
              </span>
              Searches all public GitHub repositories
            </p>
            <h1 className="word-rise text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
              <span style={{ "--w": 0 }}>Describe</span> <span style={{ "--w": 1 }}>it.</span>{" "}
              <span style={{ "--w": 2 }} className="text-shimmer">Find</span> <span style={{ "--w": 3 }} className="text-shimmer">the</span>{" "}
              <span style={{ "--w": 4 }} className="text-shimmer">repo.</span>
            </h1>
            <p className="mx-auto max-w-xl animate-rise text-base text-muted [animation-delay:450ms] sm:text-lg">
              Type a name, a keyword, or just what the project should do. Then see what it is, how to install it and whether it's maintained.
            </p>
          </header>
          <div className="relative z-20 animate-rise [animation-delay:600ms]">
            <SearchBar onSearch={search} autoFocus />
          </div>
          <div className="stagger flex flex-wrap justify-center gap-2" aria-label="Example searches">
            {EXAMPLES.map((e, i) => (
              <button key={e} type="button" onClick={() => search(e)} style={{ "--i": i + 12 }}
                className="press rounded-full border border-border bg-bg/70 px-3 py-1 text-xs text-muted backdrop-blur transition-[color,border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-accent hover:text-accent hover:shadow-md hover:shadow-glow/15">
                {e}
              </button>
            ))}
          </div>
          <p className="animate-rise text-center text-sm text-muted [animation-delay:900ms]">
            Not sure what to look for?{" "}
            <Link to="/explore" className="group link">See what's rising on GitHub this week <span aria-hidden className="icon-nudge inline-block">→</span></Link>
          </p>
        </div>
        <span aria-hidden className="scroll-hint absolute bottom-6 left-1/2 hidden h-8 w-5 -translate-x-1/2 rounded-full border-2 border-muted/50 text-muted sm:block" />
      </section>

      <SearchMarquee onTry={search} />
      <HowItWorks />

      <section data-no-reveal className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 lg:grid-cols-[1fr_1.15fr]">
        <div className="space-y-4" data-reveal="left">
          <p className="font-mono text-xs uppercase tracking-widest text-accent">Under the hood</p>
          <h2 className="text-3xl font-semibold tracking-tight text-balance">You write a sentence. We send GitHub the part that matters.</h2>
          <p className="text-muted">
            Words like “a repo that” don't help find code, so they're dropped. What's left is searched across names, descriptions, topics and READMEs,
            and results that match every word come first, sorted by how widely used they are.
          </p>
          <ul className="grid grid-cols-2 gap-3 pt-2">
            {INSIDE.map(({ icon: Icon, title, text }) => (
              <li key={title} className="card-hover group rounded-lg border border-border p-3">
                <Icon aria-hidden className="icon-wiggle mb-1.5 size-4 text-accent" />
                <p className="text-sm font-semibold">{title}</p>
                <p className="text-xs text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </div>
        <div data-reveal="right"><div className="tilt rounded-xl"><QueryDemo onTry={search} /></div></div>
      </section>

      <InsightShowcase />

      <section data-no-reveal className="mx-auto max-w-6xl px-5 pt-24">
        <div data-reveal className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-accent">Everything in one place</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Search, understand, compare, keep</h2>
        </div>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }, i) => (
            <li key={title} data-reveal style={{ "--d": `${i * 110}ms` }} className="card-hover group rounded-2xl border border-border bg-surface p-5">
              <span className="pop-z mb-3 flex size-10 items-center justify-center rounded-xl border border-border bg-bg transition-[background-color,border-color,transform] duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:border-accent/50 group-hover:bg-accent/10">
                <Icon aria-hidden className="size-4 text-accent" />
              </span>
              <h3 className="text-sm font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <DiscoverPair />
      <Audience />
      <MiniFaq />
      <FinalCta signedIn={Boolean(user)} />
    </div>
  );
}
