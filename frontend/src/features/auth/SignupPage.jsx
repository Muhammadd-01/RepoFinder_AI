import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Bookmark, Check, FolderOpen, GitCompare, History, MailCheck, X } from "lucide-react";
import clsx from "clsx";
import Button from "../../components/ui/Button";
import TextField from "../../components/ui/TextField";
import Alert from "../../components/ui/Alert";
import AuthLayout from "./AuthLayout";
import PasswordField from "./PasswordField";
import GitHubButton from "./GitHubButton";
import { useAuth } from "./authContext";
import { authErrorMessage } from "./authErrors";
import { safeNextPath } from "./safeNextPath";

const MIN_PASSWORD = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RULES = [
  { id: "length", label: `At least ${MIN_PASSWORD} characters`, test: (p) => p.length >= MIN_PASSWORD },
  { id: "letter", label: "A letter", test: (p) => /[A-Za-z]/.test(p) },
  { id: "number", label: "A number", test: (p) => /\d/.test(p) },
];

const BENEFITS = [
  { icon: Bookmark, title: "Save repositories", text: "Bookmark anything you find, with your own notes." },
  { icon: FolderOpen, title: "Build collections", text: "Group repos by project, stack or idea." },
  { icon: History, title: "Keep your history", text: "Searches and viewed repos, synced across devices." },
  { icon: GitCompare, title: "Your dashboard", text: "See what you explore most, at a glance." },
];

function PasswordChecklist({ password }) {
  return (
    <ul className="grid gap-1 text-xs" aria-label="Password requirements">
      {RULES.map((r) => {
        const ok = r.test(password);
        return (
          <li key={r.id} className={clsx("flex items-center gap-1.5", ok ? "text-success" : "text-muted")}>
            {ok ? <Check aria-hidden className="size-3.5" /> : <X aria-hidden className="size-3.5" />}
            {r.label}
            <span className="sr-only">{ok ? "(met)" : "(not met)"}</span>
          </li>
        );
      })}
    </ul>
  );
}

export default function SignupPage() {
  const { signUp, user, configured } = useAuth();
  const [params] = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState("");

  if (user) return <Navigate to={next} replace />;

  const emailError = touched.email && email && !EMAIL.test(email.trim()) ? "Enter a valid email address." : "";
  const passwordOk = RULES.every((r) => r.test(password));
  const confirmError = touched.confirm && confirm && confirm !== password ? "Passwords don't match." : "";
  const canSubmit = configured && EMAIL.test(email.trim()) && passwordOk && confirm === password;

  async function onSubmit(event) {
    event.preventDefault();
    setTouched({ email: true, confirm: true });
    if (!canSubmit) return;
    setError("");
    setSubmitting(true);
    try {
      const { needsConfirmation } = await signUp(email.trim(), password, fullName.trim());
      if (needsConfirmation) setSentTo(email.trim());
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (sentTo) {
    return (
      <AuthLayout title="Check your email">
        <div className="space-y-3 text-center">
          <MailCheck aria-hidden className="mx-auto size-10 text-success" />
          <p className="text-sm">
            We sent a confirmation link to <strong>{sentTo}</strong>.
          </p>
          <p className="text-sm text-muted">
            Open it to activate your account. If it doesn't arrive in a few minutes, check your spam folder.
          </p>
          <Button as={Link} to="/login" variant="secondary" size="lg" className="mt-2 w-full">
            Go to sign in
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <div className="grid min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden border-r border-border bg-header px-12 py-16 lg:flex lg:flex-col lg:justify-center">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(600px circle at 0% 0%, color-mix(in srgb, var(--color-primary) 22%, transparent), transparent 60%), radial-gradient(500px circle at 100% 100%, color-mix(in srgb, var(--color-accent) 20%, transparent), transparent 60%)",
          }}
        />
        <div className="relative max-w-md space-y-8">
          <div className="space-y-3">
            <h2 className="text-3xl font-semibold tracking-tight text-balance">
              Create your free account
            </h2>
            <p className="text-muted">
              Search works without one. An account lets you keep what you find.
            </p>
          </div>
          <ul className="space-y-5">
            {BENEFITS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface">
                  <Icon aria-hidden className="size-4 text-accent" />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-sm text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <div className="flex items-start justify-center px-4 py-10 sm:py-14 lg:items-center">
        <div className="w-full max-w-[400px]">
          <div className="mb-6 space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight">Sign up to RepoFinder</h1>
            <p className="text-sm text-muted">
              Already have an account?{" "}
              <Link to={`/login${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`} className="link">
                Sign in →
              </Link>
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            {!configured && <Alert tone="error">Sign-up isn't configured on this deployment.</Alert>}
            {error && <Alert tone="error">{error}</Alert>}
            <GitHubButton next={next} label="Sign up with GitHub" />
            <TextField
              label="Name (optional)"
              autoComplete="name"
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <TextField
              label="Email address"
              type="email"
              autoComplete="email"
              required
              value={email}
              error={emailError}
              onBlur={() => setTouched((t) => ({ ...t, email: true }))}
              onChange={(e) => setEmail(e.target.value)}
            />
            <div className="space-y-2">
              <PasswordField
                label="Password"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <PasswordChecklist password={password} />
            </div>
            <PasswordField
              label="Confirm password"
              autoComplete="new-password"
              required
              value={confirm}
              error={confirmError}
              onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
              onChange={(e) => setConfirm(e.target.value)}
            />
            <Button type="submit" size="lg" className="w-full" loading={submitting} disabled={!canSubmit}>
              Create account
            </Button>
            <p className="text-xs text-muted">
              We use your email only to sign you in and to reset your password.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
