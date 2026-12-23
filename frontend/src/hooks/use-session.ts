"use client";

import { useQuery } from "@tanstack/react-query";
import { getSession } from "@/lib/auth/session";
import { sessionKey } from "@/lib/query/client";
import { useAuthStore } from "@/stores/use-auth-store";

/** const { data: account, isPending, error, refetch } = useSession(); */
export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: async ({ signal }) => {
      const data = await getSession(signal);
      if (data) {
        useAuthStore.getState().setAuth({ user: data });
      } else {
        useAuthStore.getState().clearAuth();
      }
      return data;
    },
    // Always stale so QueryProvider re-checks the session when the tab regains focus, but new
    // observers reuse the cached account instead of calling /users/me on every component mount.
    staleTime: 0,
    refetchOnMount: false,
    // A failed check (e.g. 429) must not re-run when a guard mounts: SiteShell swaps guards on
    // loading/error, so a retry on mount flips it back to loading and loops /users/me forever.
    retryOnMount: false,
    retry: false,
  });
}
