import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      retry: (count, error) => {
        // Never retry client errors or rate limits; retry transient failures once.
        if (error?.status && error.status < 500) return false;
        return count < 1;
      },
    },
  },
});
