// Guest search history lives only in this browser (never sent to the server).
const KEY = "repofinder.searchHistory";
const MAX = 30;

export function readLocalHistory() {
  try {
    const items = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(items) ? items.filter((i) => typeof i?.query === "string") : [];
  } catch {
    return [];
  }
}

export function addLocalHistory(query, resultCount) {
  const q = query.trim();
  if (!q) return;
  const rest = readLocalHistory().filter((i) => i.query.toLowerCase() !== q.toLowerCase());
  const next = [{ query: q, result_count: resultCount ?? null, created_at: new Date().toISOString() }, ...rest].slice(0, MAX);
  localStorage.setItem(KEY, JSON.stringify(next));
}

export function clearLocalHistory() {
  localStorage.removeItem(KEY);
}

export function removeLocalHistory(query) {
  localStorage.setItem(KEY, JSON.stringify(readLocalHistory().filter((i) => i.query !== query)));
}
