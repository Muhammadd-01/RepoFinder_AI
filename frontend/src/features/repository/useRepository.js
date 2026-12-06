import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/apiClient";

const opts = { staleTime: 10 * 60_000 };
export const useRepoOverview = (full) =>
  useQuery({ queryKey: ["repo", full], queryFn: ({ signal }) => api(`/repositories/${full}`, { signal }), ...opts });
export const useRepoStructure = (full, enabled = true) =>
  useQuery({ queryKey: ["repo", full, "structure"], queryFn: ({ signal }) => api(`/repositories/${full}/structure`, { signal }), enabled, ...opts });
export const useRepoActivity = (full, enabled = true) =>
  useQuery({ queryKey: ["repo", full, "activity"], queryFn: ({ signal }) => api(`/repositories/${full}/activity`, { signal }), enabled, ...opts });
