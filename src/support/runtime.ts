import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supportRequest } from "@/providers/app-providers";
import { useConnection } from "@/providers/connection";
import { interval, supportApi, type RoleFilter } from "./model";

function useSupport(userId: string) {
  const { active, connected } = useConnection();
  const enabled = active && connected === true;
  const client = useQueryClient();
  const scope = useMemo(() => ["support", userId], [userId]);
  useEffect(() => {
    if (!enabled) void client.cancelQueries({ queryKey: scope });
  }, [client, enabled, scope]);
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
      networkMode: "always" as const,
      retry: false,
      gcTime: 0,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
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
