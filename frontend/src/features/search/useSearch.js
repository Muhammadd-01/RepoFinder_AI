import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "../../lib/apiClient";

export function useSearch({ q, page, sort, order, stage, match, filters }) {
  return useQuery({
    queryKey: ["search", q, page, sort, order, stage ?? null, match, filters],
    // Public request without the user's token, so the CDN can cache it for everyone.
    queryFn: ({ signal }) =>
      api("/search", { signal, params: { q, page, sort, order, stage, match, per_page: match === "best" ? 30 : 20, ...filters } }),
    enabled: Boolean(q),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
}
