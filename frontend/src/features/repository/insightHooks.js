import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/apiClient";
import { useAuth } from "../auth/authContext";

export const useHealth = (full, enabled = true) =>
  useQuery({
    queryKey: ["repo", full, "health"],
    queryFn: ({ signal }) => api(`/repositories/${full}/health`, { signal }),
    enabled,
    staleTime: 15 * 60_000,
  });

/** The user's followed repositories. With check=true the server also looks up each one's latest release. */
export function useFollows(check = false) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["follows", user?.id, check],
    queryFn: ({ signal }) => api("/follows", { auth: true, signal, params: { check } }),
    enabled: Boolean(user),
    staleTime: check ? 5 * 60_000 : 60_000,
  });
}
