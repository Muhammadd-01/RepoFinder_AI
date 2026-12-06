// The URL is the single source of truth for a search, so results can be shared,
// bookmarked and restored with the back button.

export const FILTER_KEYS = [
  "language", "min_stars", "min_forks", "license", "created_after", "pushed_after",
  "include_forks", "archived", "topic", "owner",
];
export const SORTS = [
  { value: "best-match", label: "Best match" },
  { value: "stars", label: "Most stars" },
  { value: "forks", label: "Most forks" },
  { value: "updated", label: "Recently updated" },
  { value: "help-wanted-issues", label: "Help-wanted issues" },
];

export function readSearch(params) {
  const filters = {};
  for (const key of FILTER_KEYS) {
    const value = params.get(key);
    if (value !== null && value !== "") filters[key] = value;
  }
  const stage = params.get("stage");
  return {
    q: (params.get("q") ?? "").trim(),
    page: Math.max(1, Number(params.get("page")) || 1),
    sort: params.get("sort") || "best-match",
    order: params.get("order") === "asc" ? "asc" : "desc",
    stage: stage === null || stage === "" ? undefined : Number(stage),
    // "best" hides results that don't match every term; "all" is GitHub's raw list.
    match: params.get("match") === "all" ? "all" : "best",
    category: params.get("cat") || "",
    filters,
  };
}

export function writeSearch({ q, page = 1, sort, order, stage, match, category, filters = {} }) {
  const params = new URLSearchParams();
  params.set("q", q);
  if (page > 1) params.set("page", String(page));
  if (sort && sort !== "best-match") params.set("sort", sort);
  if (order === "asc") params.set("order", "asc");
  if (stage !== undefined && page > 1) params.set("stage", String(stage));
  if (match === "all") params.set("match", "all");
  if (category) params.set("cat", category);
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (value !== undefined && value !== null && value !== "" && value !== false && !(key === "archived" && value === "any")) {
      params.set(key, String(value));
    }
  }
  return params;
}

export function activeFilterCount(filters) {
  return FILTER_KEYS.filter((k) => filters[k] !== undefined && filters[k] !== "" && !(k === "archived" && filters[k] === "any")).length;
}
