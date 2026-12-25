import { Platform } from "react-native";
import {
  darkColors,
  lightColors,
  themeColors,
  type ThemeColors,
  type ThemeMode,
} from "./colors";

export { darkColors, lightColors, themeColors, type ThemeColors, type ThemeMode };

export const colors = {
  text: lightColors.text,
  muted: lightColors.muted,
  white: lightColors.white,
  subtle: lightColors.subtle,
  divider: lightColors.divider,
  border: lightColors.borderSubtle,
  offer: lightColors.offer,
  badge: lightColors.badge,
} as const;

export const fontFamily = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, Helvetica, sans-serif',
  ios: "System",
  default: "sans-serif",
});

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  section: 48,
  sectionLarge: 64,
} as const;

export const radii = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  pill: 999,
} as const;

export const layout = {
  maxContentWidth: 1200,
  maxReadingWidth: 680,
  minTouchTarget: 44,
  controlHeight: 44,
  compactControlHeight: 36,
  bottomNavigationHeight: 54,
  bottomNavigationInset: 20,
  phoneGutter: 13,
  tabletGutter: 24,
  desktopGutter: 34,
  gridGap: 12,
} as const;

export const shadows = {
  header: Platform.select({
    android: "0 2px 4px rgba(0, 0, 0, 0.06)",
    default: "0 5px 16px rgba(17, 24, 39, 0.09)",
  }),
  control: Platform.select({
    android: "0 2px 4px rgba(0, 0, 0, 0.08)",
    default: "0 6px 16px rgba(15, 23, 42, 0.12), 0 1px 3px rgba(15, 23, 42, 0.07)",
  }),
  card: Platform.select({
    android: "0 2px 6px rgba(0, 0, 0, 0.07)",
    default: "0 12px 27px rgba(35, 36, 50, 0.11)",
  }),
  primary: Platform.select({
    android: "0 3px 6px rgba(0, 0, 0, 0.22)",
    default: "0 11px 24px rgba(8, 10, 15, 0.3), 0 3px 8px rgba(8, 10, 15, 0.18)",
  }),
  secondary: Platform.select({
    android: "0 3px 6px rgba(0, 0, 0, 0.14)",
    default: "0 11px 25px rgba(24, 28, 40, 0.15), 0 3px 8px rgba(24, 28, 40, 0.08)",
  }),
  pin: Platform.select({
    android: "0 2px 4px rgba(0, 0, 0, 0.1)",
    default: "0 3px 11px rgba(20,24,35,0.12)",
  }),
} as const;
