import { useEffect, useState } from "react";
import * as Location from "expo-location";
import { point, type Point } from "./model";

export async function permission() {
  const permission = await Location.requestForegroundPermissionsAsync();
  return permission.granted && (await Location.hasServicesEnabledAsync());
}

type Send = (fix: Point, signal: AbortSignal) => Promise<void>;
type Tracking = { fix?: Point; issue?: "permission" | "position" | "upload" };

export function useTracking(enabled: boolean, upload: Send) {
  const [tracking, set] = useState<Tracking>({});
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;
    let expiry: ReturnType<typeof setTimeout>;
    let delayed: ReturnType<typeof setTimeout>;
    async function tick() {
      let issue: Tracking["issue"] = "permission";
      let interval = 15_000;
      try {
        if (
          !(await Location.getForegroundPermissionsAsync()).granted ||
          !(await Location.hasServicesEnabledAsync())
        ) {
          clearTimeout(expiry);
          if (!signal.aborted) set({ issue });
          return;
        }
        if (signal.aborted) return;
        issue = "position";
        // The system can take an unbounded time to acquire a fix.
        // Let the user retry if the location provider stalls.
        delayed = setTimeout(() => {
          if (!signal.aborted) set({ issue: "position" });
        }, 30_000);
        const sample = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }).finally(() => clearTimeout(delayed));
        if (signal.aborted) return;
        const fix = point(sample.coords.latitude, sample.coords.longitude);
        if (
          !fix ||
          sample.mocked ||
          !(Math.abs(Date.now() - sample.timestamp) <= 30_000)
        )
          throw new Error("Unusable position");
        issue = "upload";
        await upload(fix, signal);
        if (signal.aborted) return;
        const remaining = 30_000 - Math.abs(Date.now() - sample.timestamp);
        if (remaining <= 0) {
          set({ issue: "position" });
        } else {
          clearTimeout(expiry);
          set({ fix });
          expiry = setTimeout(() => set({ issue: "position" }), remaining);
        }
      } catch {
        interval = 45_000;
        clearTimeout(expiry);
        if (!signal.aborted) set({ issue });
        if (issue === "permission") return;
      }
      if (!signal.aborted) timer = setTimeout(tick, interval);
    }
    void tick();
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearTimeout(delayed);
      clearTimeout(expiry);
      set({});
    };
  }, [enabled, upload, attempt]);
  return {
    ...(enabled ? tracking : {}),
    retry: async () => {
      try {
        if (await permission()) {
          retry((a) => a + 1);
          return;
        }
      } catch {}
      set({ issue: "permission" });
    },
  };
}
