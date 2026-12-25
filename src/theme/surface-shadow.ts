import { Platform, type ViewStyle } from "react-native";

export function surfaceShadow(shadow: string): ViewStyle {
  if (Platform.OS !== "android") return { boxShadow: shadow };
  return { elevation: shadow === "none" ? 0 : 2 };
}
