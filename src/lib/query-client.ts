import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: 0,
    },
  },
})

/**
 * Clears all in-memory TanStack Query caches.
 * Must be invoked on sign-out, account switch, block actions, and privacy changes.
 */
export function clearSensitiveCaches(): void {
  queryClient.clear()
}

