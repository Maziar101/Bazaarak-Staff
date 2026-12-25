import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import NetInfo from "@react-native-community/netinfo";

// Avoid NetInfo’s external probe. Its fallback reachability flag is false when
// probes are disabled, so use the native link and let API errors signal outages.
if (Platform.OS !== "web")
  NetInfo.configure({ reachabilityShouldRun: () => false });
export function useConnection() {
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
