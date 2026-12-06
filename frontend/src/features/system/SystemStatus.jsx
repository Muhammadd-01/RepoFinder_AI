import { CheckCircle2, CircleAlert, Loader2 } from "lucide-react";
import clsx from "clsx";
import { useHealth } from "./useHealth";
import { isSupabaseConfigured } from "../../lib/supabaseClient";

function Row({ ok, label, detail }) {
  const Icon = ok ? CheckCircle2 : CircleAlert;
  return (
    <li className="flex items-start gap-2 text-sm">
      <Icon
        aria-hidden
        className={clsx("mt-0.5 size-4 shrink-0", ok ? "text-success" : "text-warning")}
      />
      <span>
        <span className="text-text">{label}</span>
        {detail && <span className="text-muted"> — {detail}</span>}
      </span>
    </li>
  );
}

/** Development aid: shows whether the API, GitHub and Supabase are configured. */
export default function SystemStatus() {
  const { data, isLoading, isError, error } = useHealth();

  return (
    <section
      aria-labelledby="status-heading"
      className="rounded-md border border-border bg-surface p-5"
    >
      <h2 id="status-heading" className="mb-3 text-sm font-medium text-muted">
        System status
      </h2>
      {isLoading && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Loader2 aria-hidden className="size-4 animate-spin" /> Checking services…
        </p>
      )}
      {isError && <Row ok={false} label="API" detail={error.message} />}
      {data && (
        <ul className="space-y-2">
          <Row ok label="API" detail="FastAPI responding" />
          <Row
            ok={data.github.ok}
            label="GitHub"
            detail={
              data.github.ok
                ? `search ${data.github.rate_limit.search.remaining}/${data.github.rate_limit.search.limit} per minute, core ${data.github.rate_limit.core.remaining}/${data.github.rate_limit.core.limit} per hour`
                : data.github.reason
            }
          />
          <Row
            ok={data.supabase.ok}
            label="Supabase (server)"
            detail={data.supabase.ok ? "reachable" : data.supabase.reason}
          />
          <Row
            ok={isSupabaseConfigured}
            label="Supabase (browser)"
            detail={
              isSupabaseConfigured
                ? "publishable key loaded"
                : "VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY not set"
            }
          />
          {data.missing_config.length > 0 && (
            <Row ok={false} label="Missing settings" detail={data.missing_config.join(", ")} />
          )}
        </ul>
      )}
    </section>
  );
}
