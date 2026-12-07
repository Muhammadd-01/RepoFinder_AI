import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../lib/apiClient";
import { toastError } from "../../lib/errors";
import { useAuth } from "../auth/authContext";

export function useCollections(search = "") {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["collections", user?.id, search],
    queryFn: ({ signal }) => api("/collections", { auth: true, signal, params: { q: search || undefined } }),
    enabled: Boolean(user),
  });
}

export function useCollection(id) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["collections", user?.id, "one", id],
    queryFn: ({ signal }) => api(`/collections/${id}`, { auth: true, signal }),
    enabled: Boolean(user && id),
  });
}

export function useCollectionMutations() {
  const qc = useQueryClient();
  const done = (msg) => () => {
    qc.invalidateQueries({ queryKey: ["collections"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    if (msg) toast.success(msg);
  };
  const onError = toastError;
  return {
    create: useMutation({ mutationFn: (body) => api("/collections", { method: "POST", auth: true, body }), onSuccess: done("Collection created"), onError }),
    update: useMutation({ mutationFn: ({ id, ...body }) => api(`/collections/${id}`, { method: "PATCH", auth: true, body }), onSuccess: done("Collection updated"), onError }),
    remove: useMutation({ mutationFn: (id) => api(`/collections/${id}`, { method: "DELETE", auth: true }), onSuccess: done("Collection deleted"), onError }),
    addRepo: useMutation({ mutationFn: ({ id, repo }) => api(`/collections/${id}/repositories`, { method: "POST", auth: true, body: repo }), onSuccess: done("Added to collection"), onError }),
    removeRepo: useMutation({ mutationFn: ({ id, itemId }) => api(`/collections/${id}/repositories/${itemId}`, { method: "DELETE", auth: true }), onSuccess: done("Removed from collection"), onError }),
  };
}

/** Accepts a search/overview repo or a bookmark row. */
export function collectionItem(r) {
  if (r.repository_full_name) {
    return { repository_full_name: r.repository_full_name, repository_url: r.repository_url, repository_id: r.repository_id ?? null,
      description: r.description ?? null, primary_language: r.primary_language ?? null, stars: r.stars ?? null };
  }
  return { repository_full_name: r.full_name, repository_url: r.html_url, repository_id: r.id,
    description: r.description ? r.description.slice(0, 2000) : null, primary_language: r.language, stars: r.stars };
}
