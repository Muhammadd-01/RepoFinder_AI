/** An http(s) link from outside data (a profile's blog, a repo's homepage), or null. */
export function safeUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const text = value.trim();
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.username || url.password ? null : url.href;
  } catch {
    return null;
  }
}
