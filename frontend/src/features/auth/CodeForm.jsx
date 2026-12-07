import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { authErrorMessage } from "./authErrors";

// Supabase codes are 6 digits by default; a project can be set to use up to 10.
const MIN = 6;
const MAX = 10;
const RESEND_AFTER = 60; // seconds; Supabase refuses faster resends

/** Enter the code from an email. `onVerify(code)` and `onResend()` throw on failure. */
export default function CodeForm({ intro, submitLabel = "Verify", onVerify, onResend, initialWait = RESEND_AFTER }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [wait, setWait] = useState(initialWait);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function run(kind, action) {
    setError("");
    setNotice("");
    setBusy(kind);
    try {
      await action();
      return true;
    } catch (err) {
      setError(authErrorMessage(err));
      return false;
    } finally {
      setBusy("");
    }
  }

  async function resend() {
    if (await run("resend", onResend)) {
      setCode("");
      setWait(RESEND_AFTER);
      setNotice("New code sent. Use the newest email; older codes no longer work.");
    }
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length >= MIN && !busy) run("verify", () => onVerify(code));
      }}
    >
      <MailCheck aria-hidden className="mx-auto size-10 text-success" />
      <p className="text-center text-sm">{intro}</p>
      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      <input
        aria-label="Code from your email"
        autoFocus
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="••••••"
        value={code}
        // Pasted codes often carry spaces; keep only the digits.
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, MAX))}
        className="h-14 w-full border border-border bg-bg text-center font-mono text-2xl tracking-[0.3em] text-text placeholder:text-muted/50 focus:border-accent focus:outline-none"
      />
      <Button type="submit" size="lg" className="w-full" loading={busy === "verify"} disabled={code.length < MIN || Boolean(busy)}>
        {submitLabel}
      </Button>
      <p className="text-center text-xs text-muted">
        Nothing yet? Check your spam folder, or{" "}
        {wait > 0 ? (
          <span>resend in {wait}s</span>
        ) : (
          <button type="button" className="link" disabled={Boolean(busy)} onClick={resend}>send a new code</button>
        )}
        .
      </p>
    </form>
  );
}
