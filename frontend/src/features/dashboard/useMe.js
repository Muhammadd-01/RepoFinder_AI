import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/apiClient";
import { useAuth } from "../auth/authContext";

export function useMe() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["me", user?.id],
    queryFn: ({ signal }) => api("/users/me", { auth: true, signal }),
    enabled: Boolean(user),
  });
}
