import { QueryClient } from "@tanstack/react-query";

const QUERY_STALE_TIME = 2 * 60_000;
const QUERY_GC_TIME = 10 * 60_000;

export function createQueryClient() {
  return new QueryClient({ defaultOptions: {
    queries: {
      staleTime: QUERY_STALE_TIME,
      gcTime: QUERY_GC_TIME,
      retry: 1,
      refetchOnWindowFocus: true,
    },
    mutations: { retry: false },
  } });
}
// Private feature queries must include the current user and every applicable filter.
export const queryKeys = {
  user: (userId: string) => ["user", userId] as const,
};
