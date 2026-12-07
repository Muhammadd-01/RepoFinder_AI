import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Blocks, Boxes, Brain, Database, Hash, LayoutGrid, Search, Server, Shield, Smartphone, Terminal, Wrench,
} from "lucide-react";
import clsx from "clsx";

// A curated directory of well-known GitHub topics, grouped. No login and no
// backend call: each topic is a shortcut into the normal public search.
const GROUPS = [
  { title: "Web", icon: LayoutGrid, topics: ["react", "vue", "nextjs", "svelte", "tailwindcss", "django", "laravel", "fastapi", "express", "rails", "astro", "htmx"] },
  { title: "Mobile", icon: Smartphone, topics: ["flutter", "react-native", "swift", "kotlin", "android", "ios", "jetpack-compose", "expo"] },
  { title: "AI & ML", icon: Brain, topics: ["machine-learning", "deep-learning", "llm", "pytorch", "tensorflow", "nlp", "computer-vision", "stable-diffusion", "rag", "transformers"] },
  { title: "DevOps & infra", icon: Server, topics: ["docker", "kubernetes", "terraform", "ansible", "ci-cd", "prometheus", "grafana", "helm", "nginx"] },
  { title: "Data", icon: Database, topics: ["pandas", "spark", "airflow", "dbt", "postgresql", "elasticsearch", "kafka", "duckdb", "clickhouse"] },
  { title: "Languages", icon: Blocks, topics: ["rust", "go", "typescript", "python", "cpp", "java", "zig", "elixir", "ruby"] },
  { title: "Tools & CLI", icon: Terminal, topics: ["cli", "automation", "vscode", "neovim", "git", "self-hosted", "productivity", "dotfiles"] },
  { title: "Security", icon: Shield, topics: ["security", "cryptography", "pentesting", "oauth", "authentication", "privacy"] },
  { title: "Games & graphics", icon: Boxes, topics: ["game-engine", "gamedev", "webgl", "shaders", "godot", "bevy", "three-js"] },
  { title: "Developer tools", icon: Wrench, topics: ["compiler", "static-analysis", "testing", "monorepo", "bundler", "linter", "orm"] },
];

const ALL = GROUPS.flatMap((g) => g.topics.map((t) => ({ topic: t, group: g.title })));

export default function TopicsPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  useEffect(() => {
    document.title = "Topics · RepoFinder AI";
  }, []);

  const needle = q.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!needle) return null;
    return ALL.filter(({ topic }) => topic.includes(needle)).slice(0, 60);
  }, [needle]);

  const open = (topic) => navigate(`/search?q=${encodeURIComponent(topic)}`);

  const Chip = ({ topic }) => (
    <button
      type="button"
      onClick={() => open(topic)}
      className="press group/chip inline-flex items-center gap-1.5 rounded-full border border-border bg-bg px-3 py-1.5 text-sm text-muted transition-[color,border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-accent hover:text-accent hover:shadow-md hover:shadow-glow/15"
    >
      <Hash aria-hidden className="size-3.5 opacity-60 transition-transform group-hover/chip:rotate-12" />
      {topic}
    </button>
  );

  return (
    <div>
      <section data-no-reveal className="relative mx-auto mt-4 w-[calc(100%-2rem)] max-w-6xl overflow-hidden rounded-[2rem] border border-border bg-surface">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-accent/10 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-5 py-12">
          <p className="flex items-center gap-2 text-sm font-medium text-accent"><Hash aria-hidden className="size-4" /> Topics</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Browse GitHub by topic</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Not sure what to type? Pick a topic to jump straight into a search. These are public GitHub topics — the same ones you'd filter by on GitHub.
          </p>
          <div className="relative mt-6 max-w-md">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && filtered?.length && open(filtered[0].topic)}
              placeholder="Filter topics, e.g. react, rust, docker…"
              aria-label="Filter topics"
              className="h-11 w-full rounded-full border border-border bg-bg pl-10 pr-4 text-sm focus:border-accent focus:outline-none"
            />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-5 py-10">
        {filtered ? (
          filtered.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted">
              No topic matches “{q}”. You can still{" "}
              <button type="button" onClick={() => open(q.trim())} className="link">search GitHub for “{q.trim()}”</button>.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {filtered.map(({ topic }) => <Chip key={topic} topic={topic} />)}
            </div>
          )
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {GROUPS.map(({ title, icon: Icon, topics }, i) => (
              <section
                key={title}
                data-reveal
                style={{ "--d": `${(i % 3) * 80}ms` }}
                className={clsx("card-hover group flex flex-col rounded-2xl border border-border bg-surface p-5")}
              >
                <h2 className="pop-z mb-3 flex items-center gap-2 font-semibold">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-accent/10 transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">
                    <Icon aria-hidden className="size-4 text-accent" />
                  </span>
                  {title}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {topics.map((t) => <Chip key={t} topic={t} />)}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
