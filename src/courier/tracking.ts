import { StaffError } from "../api/http.ts";
import type { Leg } from "./model.ts";

export function needsLocation(
  online: boolean | undefined,
  onDuty: boolean | null | undefined,
  mission: Leg | null,
) {
  // Off-duty couriers may still be completing an assignment.
  const delivering =
    mission &&
    ["pending_pickup", "picked_up", "delivering"].includes(mission.status);
  return !!online && (onDuty !== false || !!delivering);
}
type Subscribe<T> = (
  receive: (sample: T) => void,
  failed: () => void,
) => Promise<{ remove(): void }>;

// Subscribing can complete after the first callback or a navigation/unmount.
// In either order, release the native or browser handle exactly once.
export function singleFix<T>(
  subscribe: Subscribe<T>,
  signal: AbortSignal,
  timeout = 30_000,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let done = false;
    let subscription: Awaited<ReturnType<Subscribe<T>>> | undefined;
    const timer = setTimeout(cancel, timeout);
    function finish() {
      if (done) return false;
      done = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      subscription?.remove();
      return true;
    }
    function cancel() {
      if (finish()) reject(new Error("Position unavailable"));
    }
    if (signal.aborted) return cancel();
    signal.addEventListener("abort", cancel);
    try {
      subscribe((sample) => {
        if (finish()) resolve(sample);
      }, cancel).then((handle) => {
        if (done) handle.remove();
        else subscription = handle;
      }, cancel);
    } catch {
      cancel();
    }
  });
}

export function trackingDelay(error: unknown) {
  if (error instanceof StaffError) {
    if (["denied", "expired", "invalid", "rejected"].includes(error.code))
      return false;
    if (error.code === "limited") return 120_000;
  }
  return 45_000;
}
