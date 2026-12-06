import { useSyncExternalStore } from "react";

// Repositories opened in this browser, newest first. Kept locally for guests and
// signed-in users alike; nothing is sent to the server.
const KEY = "repofinder.recentRepos";
export const MAX_RECENT = 12;
const listeners = new Set();
const EMPTY = [];

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((r) => typeof r?.full_name === "string").slice(0, MAX_RECENT) : EMPTY;
  } catch {
    return EMPTY;
  }
}
let snapshot = typeof localStorage === "undefined" ? EMPTY : read();

function write(next) {
  snapshot = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: keep the in-memory list.
  }
  listeners.forEach((l) => l());
}

/** Move a repository to the front of the list. */
export function addRecentRepo(repo) {
  const entry = {
    full_name: repo.full_name,
    description: repo.description ?? null,
    language: repo.language ?? null,
    stars: repo.stars ?? 0,
    avatar_url: repo.owner?.avatar_url ?? null,
    viewed_at: new Date().toISOString(),
  };
  const rest = snapshot.filter((r) => r.full_name.toLowerCase() !== entry.full_name.toLowerCase());
  write([entry, ...rest].slice(0, MAX_RECENT));
}
export const clearRecentRepos = () => write([]);

export function useRecentRepos() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => snapshot,
    () => EMPTY
  );
}
