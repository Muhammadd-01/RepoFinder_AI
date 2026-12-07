import { useEffect, useState } from "react";
import { CircleAlert, RotateCw, Timer } from "lucide-react";
import Button from "./Button";
import { friendlyError } from "../../lib/errors";

/** Shows an API error; for rate limits, counts down and offers retry when time is up. */
export default function ErrorState({ error, onRetry }) {
  const retryAfter = error?.retryAfter ?? error?.details?.retry_after ?? null;
  // Parents remount this per error (key), so the deadline is fixed at first render.
  const [deadline] = useState(() => (retryAfter ? Date.now() + retryAfter * 1000 : 0));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [deadline]);
  const left = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;

  const limited = error?.status === 429;
  const Icon = limited ? Timer : CircleAlert;
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-3xl border border-border bg-surface px-6 py-12 text-center">
      <Icon aria-hidden className={limited ? "size-8 text-warning" : "size-8 text-danger"} />
      <h2 className="font-medium">{limited ? "Slow down a little" : "Something went wrong"}</h2>
      <p className="max-w-md text-sm text-muted">{friendlyError(error)}</p>
      {limited && left > 0 && <p className="font-mono text-sm text-warning">Try again in {left}s</p>}
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} disabled={limited && left > 0}>
          <RotateCw aria-hidden className="size-4" /> Try again
        </Button>
      )}
    </div>
  );
}
