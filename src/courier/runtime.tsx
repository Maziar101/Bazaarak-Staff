import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { AppState, Platform } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { courierRequest } from "@/providers/app-providers";
import { StaffError } from "@/api/http";
import { courierApi, type Action } from "./api";
import { eligible, scopedMission, type Leg, type Filter } from "./model";
import { permission, useTracking } from "./location";

// Avoid NetInfo’s external probe. Its fallback reachability flag is false when
// probes are disabled, so use the native link and let API errors signal outages.
if (Platform.OS !== "web")
  NetInfo.configure({ reachabilityShouldRun: () => false });
function useConnection() {
  const [since, setSince] = useState(0);
  const [active, setActive] = useState(AppState.currentState === "active");
  const [connected, setConnected] = useState<boolean>();
  useEffect(() => {
    const listener = AppState.addEventListener("change", (s) => {
      if (s !== "active") setSince(Date.now());
      setActive(s === "active");
    });
    return () => listener.remove();
  }, []);
  useEffect(() => {
    const update = (online: boolean) => {
      if (!online) setSince(Date.now());
      setConnected(online);
    };
    if (Platform.OS !== "web")
      return NetInfo.addEventListener((s) => update(s.isConnected === true));
    const sync = () => update(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  return { active, connected, since, setSince };
}

export function failure(error: unknown) {
  if (error instanceof StaffError) {
    if (error.code === "denied") return "دسترسی به این بخش تأیید نشد.";
    if (error.code === "limited")
      return "تعداد درخواست‌ها زیاد است. کمی صبر کنید.";
    if (error.code === "invalid") return "اطلاعات دریافتی قابل تأیید نیست.";
    if (error.code === "rejected")
      return "درخواست پذیرفته نشد. وضعیت سفارش را بررسی کنید.";
  }
  return "دریافت اطلاعات از بازارک ممکن نشد.";
}

function useData(userId: string) {
  const api = useMemo(
    () => courierApi((path, options) => courierRequest(userId, path, options)),
    [userId],
  );
  const client = useQueryClient();
  const scope = useMemo(() => ["courier", userId], [userId]);
  const { active, connected, since, setSince } = useConnection();
  const ready = !!(active && connected);
  const [busy, setBusy] = useState(false);
  const [warning, warn] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    if (!ready) {
      void client.cancelQueries({ queryKey: scope });
    }
  }, [ready, client, scope]);
  const options = {
    enabled: ready,
    networkMode: "always" as const,
    refetchOnWindowFocus: false,
    gcTime: 0,
  };
  const dashboard = useQuery({
    ...options,
    queryKey: [...scope, "dashboard"],
    queryFn: ({ signal }) => api.dashboard(signal),
    refetchInterval: (q) => (busy ? false : q.state.error ? 45_000 : 15_000),
  });
  const profile = useQuery({
    ...options,
    queryKey: [...scope, "profile"],
    queryFn: ({ signal }) => api.profile(signal),
    refetchInterval: busy ? false : 60_000,
  });
  const access = profile.data?.access;
  const data = dashboard.data;
  const online = data?.presence.online;
  const confirmed =
    ready && dashboard.isSuccess && dashboard.dataUpdatedAt >= since;
  const identified =
    confirmed &&
    !!access &&
    profile.isSuccess &&
    profile.dataUpdatedAt >= since;
  const current = data?.currentMission;
  // Some mission summaries omit the store. Only supplement from the same
  // assigned leg, never from a display name or an unrelated history entry.
  const needStore = !!(
    identified &&
    access?.kind === "store" &&
    current &&
    !current.storeId
  );
  const assignment = useQuery({
    ...options,
    enabled: needStore,
    queryKey: [...scope, "assignment", needStore ? current?.id : null],
    queryFn: ({ signal }) => api.assignment(signal),
    refetchInterval: (q) => (busy ? false : q.state.error ? 45_000 : 15_000),
  });
  const verified =
    identified &&
    (!needStore || (assignment.isSuccess && assignment.dataUpdatedAt >= since));
  const tracking = useTracking(confirmed && !!online && !busy, api.location);
  let mission: Leg | null = null;
  let error =
    dashboard.error ||
    profile.error ||
    assignment.error ||
    (profile.isSuccess && !access ? new StaffError("invalid") : null);
  if (verified && access && current) {
    const storeId =
      needStore && assignment.data?.id === current.id
        ? assignment.data.storeId
        : current.storeId;
    try {
      mission = scopedMission(access, { ...current, storeId });
    } catch {
      error = new StaffError("denied");
    }
  }
  const available =
    verified &&
    online &&
    data.presence.onDuty !== false &&
    !data.currentMission &&
    !error;
  const nearby = useQuery({
    ...options,
    enabled: !!available,
    queryKey: [...scope, "nearby", access?.kind, access?.storeId, !!available],
    queryFn: ({ signal }) => api.nearby(signal),
    refetchInterval: (q) => (busy ? false : q.state.error ? 45_000 : 15_000),
  });
  const offers =
    available && nearby.isSuccess && nearby.dataUpdatedAt >= since
      ? nearby.data.filter((leg) => eligible(access!, leg))
      : undefined;
  const refresh = async () => {
    if (!ready || lock.current) return;
    warn("");
    await client.invalidateQueries({ queryKey: scope });
  };
  const canAct = verified && !error && !busy;
  const canOffer = canAct && !!offers;
  async function act(action: Action) {
    if (lock.current || !confirmed || AppState.currentState !== "active")
      return;
    if (action.kind === "presence") {
      if (action.online === online || (action.online && !canAct)) return;
    } else if (action.kind === "advance") {
      if (!canAct || mission !== action.leg) return;
    } else if (
      !canOffer ||
      !offers?.includes(action.leg) ||
      (action.kind === "accept" && !tracking.fix)
    )
      return;
    lock.current = true;
    setBusy(true);
    warn("");
    try {
      if (
        action.kind === "presence" &&
        action.online &&
        !(await permission().catch(() => false))
      ) {
        warn("برای آنلاین شدن، موقعیت مکانی و دسترسی برنامه را فعال کنید.");
        return;
      }
      if (
        AppState.currentState !== "active" ||
        Date.now() - dashboard.dataUpdatedAt > 35_000 ||
        (action.kind !== "presence" &&
          action.kind !== "advance" &&
          Date.now() - nearby.dataUpdatedAt > 35_000)
      ) {
        warn("اطلاعات در حال تازه‌سازی است. دوباره بررسی کنید.");
        return;
      }
      await client.cancelQueries({ queryKey: scope });
      await api.perform(action);
    } catch (e) {
      warn(
        e instanceof StaffError &&
          (e.code === "denied" || e.code === "limited" || e.code === "rejected")
          ? failure(e)
          : "نتیجه درخواست مشخص نیست. پیش از تلاش دوباره وضعیت را بررسی کنید.",
      );
    } finally {
      setSince(Date.now());
      await client.invalidateQueries({ queryKey: scope });
      lock.current = false;
      setBusy(false);
    }
  }
  return {
    scope,
    api,
    ready,
    offline: connected === false,
    confirmed,
    verified,
    profile: access,
    details: profile.data?.info,
    profileError:
      profile.error ||
      (profile.isSuccess && !profile.data?.info
        ? new StaffError("invalid")
        : null),
    reloadProfile: profile.refetch,
    data,
    online,
    mission,
    tracking,
    offers,
    nearbyError: nearby.error,
    error,
    busy,
    warning,
    act,
    refresh,
    canOffer,
    canAct,
  };
}

const Context = createContext<ReturnType<typeof useData> | null>(null);
export function CourierProvider({
  userId,
  children,
}: PropsWithChildren<{ userId: string }>) {
  const value = useData(userId);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useCourier() {
  const data = useContext(Context);
  if (!data) throw new Error("Courier session required");
  return data;
}
export function useHistory(filter: Filter) {
  const { scope, api, ready, busy } = useCourier();
  return useQuery({
    queryKey: [...scope, "orders", filter],
    enabled: ready,
    networkMode: "always",
    gcTime: 0,
    queryFn: ({ signal }) => api.history(filter, signal),
    refetchInterval: (q) => (busy ? false : q.state.error ? 60_000 : 30_000),
  });
}
