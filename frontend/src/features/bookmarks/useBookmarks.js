import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { api } from "../../lib/apiClient";
import { toastError } from "../../lib/errors";
import { useAuth } from "../auth/authContext";

export function useBookmarks(search = "") {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["bookmarks", user?.id, search],
    queryFn: ({ signal }) => api("/bookmarks", { auth: true, signal, params: { q: search || undefined } }),
    enabled: Boolean(user),
  });
}

/** Snapshot of a repository as stored with a bookmark. */
export function repoSnapshot(repo) {
  return {
    repository_id: repo.id,
    repository_full_name: repo.full_name,
    repository_url: repo.html_url,
    repository_name: repo.name,
    owner_login: repo.owner.login,
    description: repo.description ? repo.description.slice(0, 2000) : null,
    primary_language: repo.language,
    stars: repo.stars,
  };
}

export function useToggleBookmark() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data } = useBookmarks();
  const byName = new Map((data?.items ?? []).map((b) => [b.repository_full_name.toLowerCase(), b]));

  const mutation = useMutation({
    mutationFn: async (repo) => {
      const existing = byName.get(repo.full_name.toLowerCase());
      if (existing) {
        await api(`/bookmarks/${existing.id}`, { method: "DELETE", auth: true });
        return "removed";
      }
      await api("/bookmarks", { method: "POST", auth: true, body: repoSnapshot(repo) });
      return "saved";
    },
    onSuccess: (result, repo) => {
      toast.success(result === "saved" ? `Saved ${repo.full_name}` : `Removed ${repo.full_name}`);
      qc.invalidateQueries({ queryKey: ["bookmarks"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: toastError,
  });

  return {
    isSaved: (fullName) => byName.has(fullName.toLowerCase()),
    toggle: (repo) => {
      if (!user) {
        toast("Sign in to save repositories", {
          action: { label: "Sign in", onClick: () => navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`) },
        });
        return;
      }
      mutation.mutate(repo);
    },
    pending: mutation.isPending ? mutation.variables?.full_name : null,
  };
}
