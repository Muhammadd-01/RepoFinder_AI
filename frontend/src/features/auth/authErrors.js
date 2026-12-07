import { ApiError } from "../../lib/apiClient";

/** Turns Supabase Auth errors into messages a person can act on. */
export function authErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  const code = error?.code ?? "";
  const status = error?.status;
  const message = error?.message ?? "";

  if (code === "invalid_credentials" || /invalid login credentials/i.test(message))
    return "That email and password don't match. Check them and try again.";
  if (code === "email_not_confirmed" || /email not confirmed/i.test(message))
    return "This account hasn't been activated yet.";
  if (code === "user_already_exists" || /already registered/i.test(message))
    return "An account with this email already exists. Sign in instead.";
  if (code === "weak_password" || /password should be/i.test(message))
    return "Choose a stronger password: at least 8 characters.";
  if (code === "same_password") return "Choose a password different from your current one.";
  if (code === "over_email_send_rate_limit" || status === 429)
    return "Too many attempts. Wait a few minutes and try again.";
  if (code === "otp_expired" || /token has expired|invalid otp/i.test(message))
    return "That code is wrong or has expired. Check the newest email, or send a new code.";
  if (code === "signup_disabled") return "New sign-ups are currently turned off.";
  if (code === "validation_failed" && /email/i.test(message)) return "Enter a valid email address.";
  if (error?.name === "AuthRetryableFetchError" || /failed to fetch|network/i.test(message))
    return "Could not reach the server. Check your connection.";
  // Never show a raw error: it can contain technical details.
  return "Something went wrong. Try again.";
}
