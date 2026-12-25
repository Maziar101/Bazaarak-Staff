import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { useGlobalSearchParams, usePathname } from "expo-router";
import { interval } from "@/api/polling";
import { needsLocation } from "./tracking";
import { AppState } from "react-native";
import { useConnection } from "@/providers/connection";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { courierRequest } from "@/providers/app-providers";
import { StaffError } from "@/api/http";
import { courierApi, type Action } from "./api";
import { eligible, scopedMission, type Leg, type Filter } from "./model";
import { permission, useTracking } from "./location";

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
  const { active, connected, since: pausedAt } = useConnection();
  const [lastWrite, setSince] = useState(0);
  const since = Math.max(pausedAt, lastWrite);
  const path = usePathname();
  const { view, tab } = useGlobalSearchParams<{
    view?: string;
    tab?: string;
  }>();
  const onDeliveryScreen =
    path === "/courier" && view !== "inbox" && tab !== "income";
  const listsOffers = onDeliveryScreen && tab !== "orders" && tab !== "active";
  const account = path === "/account" && view !== "inbox";
  const ready = !!(active && connected);
  const [busy, setBusy] = useState(false);
  const [warning, warn] = useState("");
  const lock = useRef(false);
  // A permission prompt can resolve after a tab change or sign-out.
  const actionScope = useRef<AbortSignal | null>(null);
  useEffect(() => {
    if (!ready || !onDeliveryScreen) return;
    const controller = new AbortController();
    actionScope.current = controller.signal;
    return () => controller.abort();
  }, [ready, onDeliveryScreen, tab]);
  const operations = useMemo(
    () => ({
      queryKey: scope,
      predicate: (q: { queryKey: readonly unknown[] }) =>
        ["dashboard", "profile", "assignment", "nearby", "orders"].includes(
          String(q.queryKey[2]),
        ),
    }),
    [scope],
  );
  useEffect(() => {
    // Disabling an observer alone does not abort an already running read.
    void client.cancelQueries({ ...operations, type: "inactive" });
  }, [client, operations, onDeliveryScreen, account, listsOffers]);
  const options = { enabled: ready, gcTime: 0 };
  const dashboard = useQuery<Awaited<ReturnType<typeof api.dashboard>>>({
    ...options,
    queryKey: [...scope, "dashboard"],
    enabled: (q) =>
      ready && (onDeliveryScreen || q.state.data?.presence.online === true),
    queryFn: ({ signal }) => api.dashboard(signal),
    refetchInterval: (q) =>
      busy
        ? false
        : interval(
            q.state.error,
            q.state.data?.presence.online === false &&
              !q.state.data.currentMission
              ? 60_000
              : 15_000,
            45_000,
          ),
  });
  const profile = useQuery({
    ...options,
    queryKey: [...scope, "profile"],
    enabled:
      ready &&
      (onDeliveryScreen || account || dashboard.data?.presence.online === true),
    queryFn: ({ signal }) => api.profile(signal),
    refetchInterval: (q) =>
      busy ||
      (!dashboard.data?.presence.online &&
        (view === "profile" || view === "vehicle"))
        ? false
        : interval(q.state.error, 60_000),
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
    enabled: needStore && (onDeliveryScreen || !!online),
    queryKey: [...scope, "assignment", needStore ? current?.id : null],
    queryFn: ({ signal }) => api.assignment(signal),
    refetchInterval: (q) =>
      busy ? false : interval(q.state.error, 15_000, 45_000),
  });
  const verified =
    identified &&
    (!needStore || (assignment.isSuccess && assignment.dataUpdatedAt >= since));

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
  const track =
    verified &&
    !busy &&
    !error &&
    needsLocation(online, data?.presence.onDuty, mission);
  const tracking = useTracking(!!track, api.location);
  const available =
    listsOffers &&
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
    refetchInterval: (q) =>
      busy ? false : interval(q.state.error, 15_000, 45_000),
  });
  const offers =
    available && nearby.isSuccess && nearby.dataUpdatedAt >= since
      ? nearby.data.filter((leg) => eligible(access!, leg))
      : undefined;
  const refresh = async () => {
    if (!ready || lock.current) return;
    warn("");
    await client.invalidateQueries(operations, { cancelRefetch: false });
  };
  const canAct = verified && !error && !busy;
  const canOffer = canAct && !!offers;
  async function act(action: Action) {
    const origin = actionScope.current;
    if (
      !origin ||
      origin.aborted ||
      lock.current ||
      !confirmed ||
      AppState.currentState !== "active"
    )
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
    let sent = false;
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
        Date.now() - dashboard.dataUpdatedAt >
          (online === false && !current ? 75_000 : 35_000) ||
        (action.kind !== "presence" &&
          action.kind !== "advance" &&
          Date.now() - nearby.dataUpdatedAt > 35_000)
      ) {
        warn("اطلاعات در حال تازه‌سازی است. دوباره بررسی کنید.");
        return;
      }
      if (origin.aborted) return;
      await client.cancelQueries(operations);
      if (origin.aborted) return;
      sent = true;
      await api.perform(action);
    } catch (e) {
      warn(
        e instanceof StaffError &&
          (e.code === "denied" || e.code === "limited" || e.code === "rejected")
          ? failure(e)
          : "نتیجه درخواست مشخص نیست. پیش از تلاش دوباره وضعیت را بررسی کنید.",
      );
    } finally {
      if (sent || !origin.aborted) {
        setSince(Date.now());
        await client.invalidateQueries(operations);
      }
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
    track,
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

type Runtime = ReturnType<typeof useData>;
type AccountState = Pick<
  Runtime,
  | "api"
  | "scope"
  | "ready"
  | "offline"
  | "details"
  | "profile"
  | "profileError"
  | "reloadProfile"
>;
const AccountContext = createContext<AccountState | null>(null);
export function useAccount() {
  const value = useContext(AccountContext);
  if (!value) throw new Error("Courier session required");
  return value;
}
const Context = createContext<Runtime | null>(null);
export function CourierProvider({
  userId,
  children,
}: PropsWithChildren<{ userId: string }>) {
  const value = useData(userId);
  const {
    api,
    scope,
    ready,
    offline,
    details,
    profile,
    profileError,
    reloadProfile,
  } = value;
  const account = useMemo(
    () => ({
      api,
      scope,
      ready,
      offline,
      details,
      profile,
      profileError,
      reloadProfile,
    }),
    [api, scope, ready, offline, details, profile, profileError, reloadProfile],
  );
  return (
    <AccountContext.Provider value={account}>
      <Context.Provider value={value}>{children}</Context.Provider>
    </AccountContext.Provider>
  );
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
    staleTime: 10_000,
    queryFn: ({ signal }) => api.history(filter, signal),
    refetchInterval: (q) => (busy ? false : interval(q.state.error, 30_000)),
  });
}
