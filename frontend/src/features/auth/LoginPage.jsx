import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Button from "../../components/ui/Button";
import TextField from "../../components/ui/TextField";
import Alert from "../../components/ui/Alert";
import AuthLayout from "./AuthLayout";
import CodeForm from "./CodeForm";
import PasswordField from "./PasswordField";
import GitHubButton from "./GitHubButton";
import { useAuth } from "./authContext";
import { authErrorMessage } from "./authErrors";
import { safeNextPath } from "./safeNextPath";

export default function LoginPage() {
  const { signIn, emailCodes, verifyCode, resendSignupCode, user, configured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const next = safeNextPath(params.get("next") ?? location.state?.from);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(""); // email that still needs its sign-up code

  if (user) return <Navigate to={next} replace />;

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      navigate(next, { replace: true });
    } catch (err) {
      if (emailCodes && err?.code === "email_not_confirmed") setUnconfirmed(email.trim());
      else setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (unconfirmed) {
    return (
      <AuthLayout title="Confirm your email">
        <CodeForm
          initialWait={0}
          intro={<>Enter the code we emailed to <strong className="break-all">{unconfirmed}</strong> when you signed up, or send a new one.</>}
          submitLabel="Verify and sign in"
          onVerify={(code) => verifyCode(unconfirmed, code, "email")}
          onResend={() => resendSignupCode(unconfirmed)}
        />
        <button type="button" className="link mx-auto mt-3 block text-xs" onClick={() => setUnconfirmed("")}>Back to sign in</button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Sign in to RepoFinder"
      footer={
        <>
          New to RepoFinder?{" "}
          <Link to={`/signup${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`} className="link">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {!configured && <Alert tone="error">Sign-in isn't configured on this deployment.</Alert>}
        {params.get("reset") === "done" && (
          <Alert tone="success">Your password was changed. Sign in with the new one.</Alert>
        )}
        {error && <Alert tone="error">{error}</Alert>}
        <GitHubButton next={next} />
        <TextField
          label="Email address"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          label="Password"
          labelAside={emailCodes &&
            <Link to="/forgot-password" className="link text-xs">
              Forgot password?
            </Link>
          }
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={submitting}
          disabled={!configured || !email || !password}
        >
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
