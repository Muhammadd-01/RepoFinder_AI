/** Turns Supabase Auth errors into messages a person can act on. */
export function authErrorMessage(error) {
  const code = error?.code ?? "";
  const status = error?.status;
  const message = error?.message ?? "";

  if (code === "invalid_credentials" || /invalid login credentials/i.test(message))
    return "That email and password don't match. Check them and try again.";
  if (code === "email_not_confirmed" || /email not confirmed/i.test(message))
    return "Confirm your email first. Check your inbox for the link we sent.";
  if (code === "user_already_exists" || /already registered/i.test(message))
    return "An account with this email already exists. Sign in instead.";
  if (code === "weak_password" || /password should be/i.test(message))
    return "Choose a stronger password: at least 8 characters.";
  if (code === "same_password") return "Choose a password different from your current one.";
  if (code === "over_email_send_rate_limit" || status === 429)
    return "Too many emails sent recently. Wait a few minutes and try again.";
  if (code === "signup_disabled") return "New sign-ups are currently turned off.";
  if (code === "validation_failed" && /email/i.test(message)) return "Enter a valid email address.";
  if (message) return message;
  return "Something went wrong. Try again.";
}
