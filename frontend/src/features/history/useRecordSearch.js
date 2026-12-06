import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/apiClient";
import { useAuth } from "../auth/authContext";
import { addLocalHistory } from "../search/searchHistoryStore";

/** Records page-1 searches: in Supabase when signed in, in this browser for guests. */
export function useRecordSearch(q, filters, page, data) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const last = useRef("");
  useEffect(() => {
    if (!data || page !== 1 || !q) return;
    const key = `${q}|${JSON.stringify(filters)}`;
    if (last.current === key) return;
    last.current = key;
    addLocalHistory(q, data.total_count);
    if (user) {
      api("/history", { method: "POST", auth: true, body: { query: q, filters, result_count: data.total_count } })
        .then(() => qc.invalidateQueries({ queryKey: ["history"] }))
        .catch(() => {});
    }
  }, [data, page, q, filters, user, qc]);
}
