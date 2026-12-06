import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/apiClient";

export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => api("/health", { signal }),
    staleTime: 30_000,
  });
}
