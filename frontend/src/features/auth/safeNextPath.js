/**
 * Only allow redirects to paths inside this app, so a crafted link like
 * /login?next=https://evil.example can't send someone off-site after sign-in.
 */
export function safeNextPath(value, fallback = "/dashboard") {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/")) return fallback;
  // Let the browser's own parser decide: it drops tabs and newlines and reads "\\" as "/",
  // so "/<tab>/evil.example" would otherwise slip through.
  const base = "https://app.invalid";
  let url;
  try {
    url = new URL(value, base);
  } catch {
    return fallback;
  }
  if (url.origin !== base || url.pathname.startsWith("//")) return fallback;
  value = url.pathname + url.search + url.hash;
  if (/^\/(login|signup|forgot-password|reset-password)(\/|\?|$)/.test(value)) return fallback;
  return value;
}
