import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Button from "../../components/ui/Button";
import TextField from "../../components/ui/TextField";
import Alert from "../../components/ui/Alert";
import AuthLayout from "./AuthLayout";
import CodeForm from "./CodeForm";
import { useAuth } from "./authContext";
import { authErrorMessage } from "./authErrors";

export default function ForgotPasswordPage() {
  const { requestPasswordReset, verifyCode, configured, emailCodes } = useAuth();
  const navigate = useNavigate();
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

  if (!emailCodes) return <Navigate to="/login" replace />;

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We'll email you a code to choose a new one."
      footer={<Link to="/login" className="link">Back to sign in</Link>}
    >
      {sent ? (
        // Same message whether or not the account exists, so emails can't be probed.
        <CodeForm
          intro={<>If an account exists for <strong className="break-all">{email.trim()}</strong>, a code is on its way. Enter it here.</>}
          submitLabel="Continue"
          onVerify={async (code) => {
            await verifyCode(email.trim(), code, "recovery");
            navigate("/reset-password", { replace: true });
          }}
          onResend={() => requestPasswordReset(email.trim())}
        />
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
            Send code
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
