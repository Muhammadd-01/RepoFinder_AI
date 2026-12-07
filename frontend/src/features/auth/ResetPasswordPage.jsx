import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Button from "../../components/ui/Button";
import PasswordField from "./PasswordField";
import Alert from "../../components/ui/Alert";
import AuthLayout from "./AuthLayout";
import { useAuth } from "./authContext";
import { authErrorMessage } from "./authErrors";

const MIN_PASSWORD = 8;

/** Needs a session, normally the one created by entering the emailed reset code. */
export default function ResetPasswordPage() {
  const { emailCodes, updatePassword, session, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!emailCodes) return <Navigate to="/" replace />;
  if (loading) return <AuthLayout title="Reset your password"><p className="text-sm text-muted">One moment…</p></AuthLayout>;

  if (!session) {
    return (
      <AuthLayout title="Enter your code first">
        <div className="space-y-4">
          <Alert tone="error">Your reset session has expired or was already used.</Alert>
          <Button as={Link} to="/forgot-password" className="w-full">
            Get a new code
          </Button>
        </div>
      </AuthLayout>
    );
  }

  const tooShort = password && password.length < MIN_PASSWORD;
  const mismatch = confirm && confirm !== password;

  async function onSubmit(event) {
    event.preventDefault();
    if (tooShort || mismatch) return;
    setError("");
    setSubmitting(true);
    try {
      await updatePassword(password);
      await signOut();
      navigate("/login?reset=done", { replace: true });
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <PasswordField
          label="New password"
          autoComplete="new-password"
          required
          hint={`At least ${MIN_PASSWORD} characters.`}
          error={tooShort ? `Use at least ${MIN_PASSWORD} characters.` : ""}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <PasswordField
          label="Confirm new password"
          autoComplete="new-password"
          required
          error={mismatch ? "The passwords don't match." : ""}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={submitting}
          disabled={!password || !confirm || tooShort || mismatch}
        >
          Update password
        </Button>
      </form>
    </AuthLayout>
  );
}
