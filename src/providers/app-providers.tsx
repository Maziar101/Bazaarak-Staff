import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type PropsWithChildren,
} from "react";
import { Connection, useDeviceState } from "./connection";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DeviceLanguage } from "@/i18n/provider";
import { createSession } from "@/auth/session";
import { googleLogin } from "@/auth/google-client";
import { vault } from "@/auth/token-storage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      networkMode: "always",
      gcTime: 30_000,
    },
  },
});
const session = createSession(vault, undefined, googleLogin);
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
export const { loginWithGoogle, googleAvailable } = session;
export const retry = session.restore;
export const logout = session.logout;

export function AppProviders({ children }: PropsWithChildren) {
  const state = useSession();
  const connection = useDeviceState();
  const { active, connected } = connection;
  const resume = useRef(false);
  useEffect(() => {
    void session.restore();
  }, []);
  useEffect(() => {
    // One lifecycle for both roles, including the public map configuration.
    if (!active || connected === false) void queryClient.cancelQueries();
  }, [active, connected]);
  useEffect(() => {
    if (state.status !== "active") {
      resume.current = false;
      queryClient.clear();
      return;
    }
    if (!active) {
      resume.current = true;
      return;
    }
    if (!connected) {
      const expiry = setTimeout(
        () => session.expireOffline(),
        Math.max(0, state.expiresAt - Date.now()),
      );
      return () => clearTimeout(expiry);
    }
    const due = resume.current ? 0 : Math.max(0, state.checkAt - Date.now());
    resume.current = false;
    const timer = setTimeout(() => void session.restore(), due);
    return () => clearTimeout(timer);
  }, [state, active, connected]);
  return (
    <DeviceLanguage active={active} pausedAt={connection.since}>
      <Connection.Provider value={connection}>
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      </Connection.Provider>
    </DeviceLanguage>
  );
}
