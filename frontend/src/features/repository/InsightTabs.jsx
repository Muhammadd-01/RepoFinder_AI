import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, Bell, BellOff, CheckCircle2, Code2, HeartPulse, Loader2, MessageSquareQuote, PackageCheck,
  Search, Star,
} from "lucide-react";
import clsx from "clsx";
import { toast } from "sonner";
import { api } from "../../lib/apiClient";
import Button from "../../components/ui/Button";
import Skeleton from "../../components/ui/Skeleton";
import LanguageDot from "../../components/ui/LanguageDot";
import { useAuth } from "../auth/authContext";
import { formatCompact, timeAgo } from "../../lib/format";
import { friendlyError, toastError } from "../../lib/errors";
import { useFollows, useHealth } from "./insightHooks";

const opts = { staleTime: 15 * 60_000 };

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

const GRADE = {
  A: { tone: "text-success", ring: "stroke-success", label: "Strong signals" },
  B: { tone: "text-success", ring: "stroke-success", label: "Good signals" },
  C: { tone: "text-warning", ring: "stroke-warning", label: "Mixed signals" },
  D: { tone: "text-warning", ring: "stroke-warning", label: "Weak signals" },
  E: { tone: "text-danger", ring: "stroke-danger", label: "Very weak signals" },
};

function Gauge({ score, grade, size = 120 }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const g = GRADE[grade];
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="-rotate-90" width={size} height={size} aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="9" className="stroke-surface-2" />
        <circle
          cx="60" cy="60" r={r} fill="none" strokeWidth="9" strokeLinecap="round"
          className={clsx(g.ring, "transition-[stroke-dashoffset] duration-1000 ease-out")}
          strokeDasharray={c}
          strokeDashoffset={c - (c * score) / 100}
          style={{ animation: "gauge 1100ms cubic-bezier(0.22,1,0.36,1) both", "--c": c }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-semibold tabular-nums">{score}</span>
        <span className={clsx("text-xs font-semibold", g.tone)}>Grade {grade}</span>
      </div>
    </div>
  );
}

/** Compact badge for the overview sidebar. */
export function HealthBadge({ full, onOpen }) {
  const { data, isLoading } = useHealth(full);
  if (isLoading) return <Skeleton className="h-24" />;
  if (!data) return null;
  const g = GRADE[data.grade];
  return (
    <button type="button" onClick={onOpen} className="card-hover flex w-full items-center gap-4 rounded-lg border border-border bg-surface p-4 text-left">
      <Gauge score={data.score} grade={data.grade} size={72} />
      <div>
        <p className="flex items-center gap-1.5 text-sm font-semibold"><HeartPulse aria-hidden className="size-4 text-muted" />Health score</p>
        <p className={clsx("text-sm", g.tone)}>{g.label}</p>
        <p className="mt-1 text-xs text-accent">See the breakdown →</p>
      </div>
    </button>
  );
}

export function HealthTab({ full }) {
  const { data, isLoading, isError, error } = useHealth(full);
  if (isLoading) return <Skeleton className="h-72" />;
  if (isError) return <p className="text-sm text-muted">{friendlyError(error)}</p>;
  const g = GRADE[data.grade];
  return (
    <div className="grid gap-6 rounded-lg border border-border bg-surface p-6 md:grid-cols-[180px_1fr]">
      <div className="flex flex-col items-center gap-2 text-center">
        <Gauge score={data.score} grade={data.grade} size={150} />
        <p className={clsx("flex items-center gap-1.5 text-sm font-medium", g.tone)}>
          {data.score >= 55 ? <CheckCircle2 aria-hidden className="size-4" /> : <AlertTriangle aria-hidden className="size-4" />}
          {g.label}
        </p>
      </div>
      <div className="space-y-4">
        <ul className="stagger space-y-3">
          {data.parts.map((p, i) => (
            <li key={p.key} style={{ "--i": i }}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{p.label} <span className="text-xs font-normal text-muted">· weight {p.weight}%</span></span>
                <span className="tabular-nums text-muted">{p.points}/100</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2">
                <div
                  className={clsx("h-full rounded-full", p.points >= 70 ? "bg-success" : p.points >= 40 ? "bg-warning" : "bg-danger")}
                  style={{ width: `${p.points}%`, animation: "grow 900ms cubic-bezier(0.22,1,0.36,1) both", animationDelay: `${i * 70}ms` }}
                />
              </div>
              <p className="mt-1 text-xs text-muted">{p.detail}</p>
            </li>
          ))}
        </ul>
        <p className="border-t border-border pt-3 text-xs text-muted">{data.note}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Similar repositories
// ---------------------------------------------------------------------------

export function SimilarTab({ full }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["repo", full, "similar"],
    queryFn: ({ signal }) => api(`/repositories/${full}/similar`, { signal }),
    ...opts,
  });
  if (isLoading)
    return <div className="grid gap-3 sm:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32" />)}</div>;
  if (isError) return <p className="text-sm text-muted">{friendlyError(error)}</p>;
  if (!data.items.length)
    return <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted">No similar repositories found. This one has few topics to compare on.</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Matched on {data.basis.join("; ")}. Sorted by stars.</p>
      <ul className="stagger grid gap-3 sm:grid-cols-2">
        {data.items.map((r, i) => (
          <li key={r.id} style={{ "--i": i }}>
            <Link to={`/repo/${r.full_name}`} className="card-hover flex h-full flex-col gap-2 rounded-lg border border-border bg-bg p-4">
              <div className="flex items-center gap-2">
                <img src={`${r.owner.avatar_url}${r.owner.avatar_url?.includes("?") ? "&" : "?"}s=48`} alt="" className="size-6 rounded-full" loading="lazy" />
                <span className="truncate text-sm font-semibold text-accent">{r.full_name}</span>
              </div>
              <p className="line-clamp-2 text-sm text-muted">{r.description ?? "No description."}</p>
              <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                {r.language && <span className="inline-flex items-center gap-1"><LanguageDot name={r.language} className="size-2.5" />{r.language}</span>}
                <span className="inline-flex items-center gap-1"><Star aria-hidden className="size-3" />{formatCompact(r.stars)}</span>
                {r.shared_topics.length > 0 && <span>shares {r.shared_topics.join(", ")}</span>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Ask the README
// ---------------------------------------------------------------------------

const SUGGESTED = ["How do I install it?", "Does it support Docker?", "What license?", "What are the requirements?"];

function Highlight({ text, terms }) {
  if (!terms?.length) return text;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return text.split(re).map((part, i) =>
    i % 2 ? <mark key={i} className="rounded bg-warning/25 px-0.5 text-text">{part}</mark> : part
  );
}

export function AskTab({ full }) {
  const [input, setInput] = useState("");
  const [question, setQuestion] = useState("");
  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["repo", full, "ask", question.toLowerCase()],
    queryFn: ({ signal }) => api(`/repositories/${full}/ask`, { signal, params: { q: question } }),
    enabled: question.length >= 2,
    ...opts,
  });
  const ask = (q) => {
    setInput(q);
    setQuestion(q.trim());
  };
  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="flex items-center gap-2 rounded-lg border border-border bg-bg p-1.5 pl-3 shadow-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30"
      >
        <MessageSquareQuote aria-hidden className="size-4 text-muted" />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={200}
          placeholder="Ask the README, e.g. “does it support Docker?”"
          aria-label="Question about this repository"
          className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none"
        />
        <Button type="submit" size="sm" disabled={input.trim().length < 2} loading={isFetching}>Ask</Button>
      </form>
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED.map((s) => (
          <button key={s} type="button" onClick={() => ask(s)} className="press rounded-full border border-border px-3 py-1 text-xs text-muted transition-colors hover:border-accent hover:text-accent">
            {s}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">Answers are quoted straight from the README, never written by a model, so they can't make things up.</p>
      {isError && <p className="text-sm text-danger">{friendlyError(error)}</p>}
      {data && (
        <div key={question} className="stagger space-y-3">
          {data.message && (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">{data.message}</p>
          )}
          {data.answers.map((a, i) => (
            <figure key={i} style={{ "--i": i }} className="rounded-lg border border-border bg-surface p-4">
              {a.kind === "code" ? (
                <pre className="overflow-x-auto rounded-md bg-bg p-3 font-mono text-xs"><code><Highlight text={a.text} terms={a.matched} /></code></pre>
              ) : (
                <blockquote className="border-l-2 border-accent pl-3 text-sm leading-relaxed">
                  <Highlight text={a.text} terms={a.matched} />
                </blockquote>
              )}
              <figcaption className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                {a.kind === "code" ? <Code2 aria-hidden className="size-3" /> : <Search aria-hidden className="size-3" />}
                {a.source}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dependencies
// ---------------------------------------------------------------------------

const FLAG_STYLE = {
  deprecated: "border-danger/40 bg-danger/10 text-danger",
  "major behind": "border-warning/40 bg-warning/10 text-warning",
  "no release in 2+ years": "border-warning/40 bg-warning/10 text-warning",
  "not found in registry": "border-border text-muted",
};

export function DependenciesTab({ full }) {
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["repo", full, "deps"],
    queryFn: ({ signal }) => api(`/repositories/${full}/dependencies`, { signal }),
    staleTime: 60 * 60_000,
  });
  if (isLoading)
    return (
      <div className="space-y-2">
        <p className="flex items-center gap-2 text-sm text-muted"><Loader2 aria-hidden className="size-4 animate-spin" /> Checking each package against npm and PyPI…</p>
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10" />)}
      </div>
    );
  if (isError) return <p className="text-sm text-muted">{friendlyError(error)}</p>;
  if (!data.manifests.length)
    return <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted">No package.json, requirements.txt or pyproject.toml at the top of this repository, so there's nothing to check yet.</p>;
  const rows = onlyFlagged ? data.dependencies.filter((d) => d.flags.length) : data.dependencies;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5">
          <PackageCheck aria-hidden className="size-5 text-success" />
          <span className="text-sm"><strong className="tabular-nums">{data.checked}</strong> checked</span>
        </div>
        <div className={clsx("flex items-center gap-2 rounded-lg border px-4 py-2.5", data.flagged ? "border-warning/40 bg-warning/10" : "border-border bg-surface")}>
          <AlertTriangle aria-hidden className={clsx("size-5", data.flagged ? "text-warning" : "text-muted")} />
          <span className="text-sm"><strong className="tabular-nums">{data.flagged}</strong> need a look</span>
        </div>
        <label className="ml-auto flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" className="size-4 accent-accent" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} />
          Only show flagged
        </label>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-surface text-left text-xs text-muted">
            <tr><th className="px-4 py-2 font-medium">Package</th><th className="px-4 py-2 font-medium">Declared</th><th className="px-4 py-2 font-medium">Latest</th><th className="px-4 py-2 font-medium">Last update</th><th className="px-4 py-2 font-medium">Notes</th></tr>
          </thead>
          <tbody className="divide-y divide-border-muted">
            {rows.map((d) => (
              <tr key={`${d.ecosystem}-${d.name}`} className="transition-colors hover:bg-surface">
                <td className="px-4 py-2">
                  <span className="font-mono text-xs">{d.name}</span>
                  <span className="ml-2 text-[10px] uppercase text-muted">{d.ecosystem}{d.dev ? " · dev" : ""}</span>
                </td>
                <td className="px-4 py-2 font-mono text-xs text-muted">{d.spec}</td>
                <td className="px-4 py-2 font-mono text-xs">{d.latest ?? "—"}</td>
                <td className="px-4 py-2 text-xs text-muted">{d.latest_published ? timeAgo(d.latest_published) : "—"}</td>
                <td className="px-4 py-2">
                  <div className="flex flex-wrap gap-1">
                    {d.flags.length === 0 && <span className="text-xs text-success">OK</span>}
                    {d.flags.map((f) => <span key={f} className={clsx("rounded-full border px-2 py-0.5 text-[11px]", FLAG_STYLE[f])} title={f === "deprecated" ? d.deprecated_message ?? undefined : undefined}>{f}</span>)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">
        From {data.manifests.join(", ")}{data.truncated ? " (first 30 packages)" : ""}. “Major behind” compares the declared major version with the latest release. Package age is the registry's last update time.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Follow button
// ---------------------------------------------------------------------------

export function FollowButton({ repo }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const follows = useFollows(false);
  const existing = follows.data?.items.find((f) => f.repository_full_name.toLowerCase() === repo.full_name.toLowerCase());
  const mutation = useMutation({
    mutationFn: () =>
      existing
        ? api(`/follows/${existing.id}`, { method: "DELETE", auth: true })
        : api("/follows", { method: "POST", auth: true, body: { repository_full_name: repo.full_name, repository_id: repo.id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["follows"] });
      toast.success(existing ? `Unfollowed ${repo.full_name}` : `Following ${repo.full_name}. New releases will show on your dashboard.`);
    },
    onError: toastError,
  });
  return (
    <Button
      variant="secondary"
      aria-pressed={Boolean(existing)}
      loading={mutation.isPending}
      onClick={() => {
        if (!user) {
          toast("Sign in to follow releases", { action: { label: "Sign in", onClick: () => navigate(`/login?next=/repo/${repo.full_name}`) } });
          return;
        }
        mutation.mutate();
      }}
    >
      {existing ? <BellOff aria-hidden className="size-4" /> : <Bell aria-hidden className="size-4" />}
      {existing ? "Following" : "Follow releases"}
    </Button>
  );
}

