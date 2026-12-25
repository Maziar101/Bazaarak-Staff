import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { singleFix, trackingDelay } from "./tracking";
import * as Location from "expo-location";
import { point, type Point } from "./model";

export async function permission() {
  const permission = await Location.requestForegroundPermissionsAsync();
  return permission.granted && (await Location.hasServicesEnabledAsync());
}

function acquire(signal: AbortSignal) {
  return singleFix<
    Pick<Location.LocationObject, "timestamp" | "mocked"> & { coords: Point }
  >(async (receive, failed) => {
    if (Platform.OS === "web") {
      // Use the browser's own watch ID for cancellation.
      const id = navigator.geolocation.watchPosition(receive, failed, {
        enableHighAccuracy: false,
        maximumAge: 0,
        timeout: 30_000,
      });
      return { remove: () => navigator.geolocation.clearWatch(id) };
    }
    return Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        mayShowUserSettingsDialog: false,
      },
      receive,
      failed,
    );
  }, signal);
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
        const sample = await acquire(signal);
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
          set((previous) =>
            previous.fix?.latitude === fix.latitude &&
            previous.fix.longitude === fix.longitude
              ? previous
              : { fix },
          );
          expiry = setTimeout(() => set({ issue: "position" }), remaining);
        }
      } catch (error) {
        if (signal.aborted) return;
        const delay = trackingDelay(error);
        clearTimeout(expiry);
        if (!signal.aborted) set({ issue });
        if (issue === "permission" || !delay) return;
        interval = delay;
      }
      if (!signal.aborted) timer = setTimeout(tick, interval);
    }
    void tick();
    return () => {
      controller.abort();
      clearTimeout(timer);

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
