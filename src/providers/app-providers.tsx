import { useEffect, useSyncExternalStore, type PropsWithChildren } from "react";
import { AppState } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LocaleProvider } from "expo-router";
import { createSession } from "@/auth/session";
import { vault } from "@/auth/token-storage";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const session = createSession(vault);
export function useSession() {
  return useSyncExternalStore(
    session.subscribe,
    session.snapshot,
    session.snapshot,
  );
}
export const supportRequest = session.supportRequest;
export const courierRequest = session.courierRequest;
export const login = session.login;
export const retry = session.restore;
export const logout = session.logout;

export function AppProviders({ children }: PropsWithChildren) {
  const state = useSession();
  useEffect(() => {
    void session.restore();
    const listener = AppState.addEventListener("change", (value) => {
      if (value === "active" && session.snapshot().status === "active")
        void session.restore();
    });
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (state.status !== "active") {
      queryClient.clear();
      return;
    }
    const timer = setTimeout(
      () => void session.restore(),
      Math.max(0, state.checkAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <LocaleProvider direction="rtl">
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </LocaleProvider>
  );
}
