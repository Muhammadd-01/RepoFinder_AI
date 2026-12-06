/**
 * Only allow redirects to paths inside this app, so a crafted link like
 * /login?next=https://evil.example can't send someone off-site after sign-in.
 */
export function safeNextPath(value, fallback = "/dashboard") {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/^\/(login|signup|forgot-password|reset-password)(\/|\?|$)/.test(value)) return fallback;
  return value;
}
