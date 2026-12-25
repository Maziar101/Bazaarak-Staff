import { interval } from "@/api/polling";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supportRequest } from "@/providers/app-providers";
import { useConnection } from "@/providers/connection";
import { supportApi, type RoleFilter } from "./model";

function useSupport(userId: string) {
  const { active, connected } = useConnection();
  const enabled = active && connected === true;

  const scope = useMemo(() => ["support", userId], [userId]);
  const api = useMemo(
    () => supportApi((path, options) => supportRequest(userId, path, options)),
    [userId],
  );
  return {
    scope,
    api,
    offline: connected === false,
    options: {
      enabled,
      staleTime: 10_000,
    },
  };
}

export function useOrders(userId: string, page: number) {
  const { scope, api, offline, options } = useSupport(userId);
  const query = useQuery({
    ...options,
    queryKey: [...scope, "orders", page],
    queryFn: ({ signal }) => api.orders(page, signal),
    refetchInterval: (q) => interval(q.state.error, 30_000),
  });
  return { query, offline };
}

export function useUsers(userId: string, page: number, role: RoleFilter) {
  const { scope, api, offline, options } = useSupport(userId);
  const query = useQuery({
    ...options,
    queryKey: [...scope, "users", role, page],
    queryFn: ({ signal }) => api.users(page, role, signal),
    refetchInterval: (q) => interval(q.state.error, 60_000),
  });
  return { query, offline };
}
