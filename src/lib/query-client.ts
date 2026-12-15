import { QueryClient } from "@tanstack/react-query";
export function createQueryClient() {
  return new QueryClient({ defaultOptions: {
    queries: { staleTime: 30_000, gcTime: 5 * 60_000, retry: 1, refetchOnWindowFocus: false },
    mutations: { retry: false },
  } });
}
// Private feature queries must include the current user and every applicable filter.
export const queryKeys = {
  user: (userId: string) => ["user", userId] as const,
};
