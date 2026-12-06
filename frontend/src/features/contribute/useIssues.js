import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/apiClient";

export function useIssues({ kind = "good-first", language, q, repo, sort = "updated", page = 1 }, enabled = true) {
  return useQuery({
    queryKey: ["contribute", kind, language ?? "", q ?? "", repo ?? "", sort, page],
    queryFn: ({ signal }) =>
      api("/contribute/issues", {
        signal,
        params: { kind, language: language || undefined, q: q || undefined, repo: repo || undefined, sort, page, per_page: 20 },
      }),
    enabled,
    staleTime: 10 * 60_000,
    placeholderData: (prev) => prev,
  });
}
