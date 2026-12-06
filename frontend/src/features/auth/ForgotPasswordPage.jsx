import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import TextField from "../../components/ui/TextField";
import Alert from "../../components/ui/Alert";
import AuthLayout from "./AuthLayout";
import { useAuth } from "./authContext";
import { authErrorMessage } from "./authErrors";

export default function ForgotPasswordPage() {
  const { requestPasswordReset, configured } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one."
      footer={<Link to="/login" className="text-accent-2 hover:underline">Back to sign in</Link>}
    >
      {sent ? (
        // Same message whether or not the account exists, so emails can't be probed.
        <Alert tone="success">
          If an account exists for {email.trim()}, a reset link is on its way. It can take a few minutes.
        </Alert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" className="w-full" loading={submitting} disabled={!configured || !email}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
