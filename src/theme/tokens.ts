import { Platform } from "react-native";
export { lightColors } from "./colors";

export const fontFamily = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, Helvetica, sans-serif',
  ios: "System",
  default: "sans-serif",
});

export const spacing = { md: 12, lg: 16 } as const;
export const radii = { sm: 12 } as const;
export const layout = {
  minTouchTarget: 44,
  bottomNavigationHeight: 54,
  bottomNavigationInset: 20,
  phoneGutter: 13,
} as const;
