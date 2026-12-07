import { supabase } from "./supabaseClient";

// Error codes our API sends with a message written for people. Anything else
// (a proxy page, a platform error) gets a plain message instead.
const READABLE = new Set([
  "not_found", "unauthorized", "forbidden", "conflict", "invalid_request",
  "rate_limited", "upstream_error", "not_configured", "internal_error",
]);

export class ApiError extends Error {
  constructor(status, code, message, details = null, retryAfter = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfter = retryAfter;
  }
}

async function authHeader() {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Calls the same-origin API.
 * @param {string} path  e.g. "/health" (prefixed with /api)
 * @param {{ method?: string, body?: unknown, auth?: boolean, signal?: AbortSignal, params?: Record<string, unknown> }} options
 *   auth: send the user's token. Public reads leave it off so the CDN can cache them.
 */
export async function api(path, { method = "GET", body, auth = false, signal, params } = {}) {
  const query = params
    ? "?" +
      new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
      ).toString()
    : "";
  const headers = { Accept: "application/json", ...(auth ? await authHeader() : {}) };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(`/api${path}${query}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError(0, "network_error", "Could not reach the server. Check your connection.");
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error ?? {};
    const retryAfter = Number(res.headers.get("Retry-After")) || null;
    throw new ApiError(
      res.status,
      e.code ?? "http_error",
      READABLE.has(e.code) && e.message ? e.message : "Something went wrong on our side. Please try again shortly.",
      e.details ?? null,
      retryAfter
    );
  }
  return data;
}
