export type ThemeMode = "light" | "dark";

export interface ThemeColors {
  // Base backgrounds
  background: string;
  surface: string;
  surfaceSecondary: string;
  surfaceElevated: string;
  card: string;
  cardSecondary: string;

  // Text
  text: string;
  textSecondary: string;
  textMuted: string;
  white: string;

  // Borders and dividers
  border: string;
  borderSubtle: string;
  divider: string;

  // Forms and inputs
  inputBackground: string;
  inputBorder: string;
  placeholder: string;

  // Primary brand actions
  primary: string;
  primaryText: string;
  primaryGradient: [string, string];

  // Secondary actions
  secondary: string;
  secondaryText: string;

  // Status and feedback
  success: string;
  successBackground: string;
  warning: string;
  warningBackground: string;
  error: string;
  errorBackground: string;
  errorText: string;

  // Storefront specific
  badge: string;
  badgeText: string;
  offer: string;
  subtle: string;
  muted: string;
  overlay: string;

  // Navigation and toolbars
  headerBackground: string;
  headerBorder: string;
  bottomNavBackground: string;
  bottomNavBorder: string;
  tabBarActive: string;
  tabBarInactive: string;

  // Shadows
  shadowColor: string;
  cardShadow: string;
  controlShadow: string;
}

export const lightColors: ThemeColors = {
  background: "#ffffff",
  surface: "#ffffff",
  surfaceSecondary: "#f6f6f9",
  surfaceElevated: "#ffffff",
  card: "#ffffff",
  cardSecondary: "#fafafc",

  text: "#1b1b1f",
  textSecondary: "#4b4a55",
  textMuted: "#77758b",
  white: "#ffffff",

  border: "rgba(17,17,20,0.07)",
  borderSubtle: "rgba(17,17,20,0.045)",
  divider: "#e8e8e8",

  inputBackground: "#ffffff",
  inputBorder: "#dcdce0",
  placeholder: "#85838d",

  primary: "#242423",
  primaryText: "#ffffff",
  primaryGradient: ["#2b2d31", "#050506"],

  secondary: "#f4f4f7",
  secondaryText: "#1b1b1f",

  success: "#15803d",
  successBackground: "#f0fdf4",
  warning: "#b45309",
  warningBackground: "#fef3c7",
  error: "#dc2626",
  errorBackground: "#fff0f1",
  errorText: "#a02733",

  badge: "#fff0d2",
  badgeText: "#78350f",
  offer: "#fbf8f2",
  subtle: "#f4f4f7",
  muted: "#77758b",
  overlay: "rgba(17,17,20,0.54)",

  headerBackground: "#ffffff",
  headerBorder: "#e8e8e8",
  bottomNavBackground: "rgba(255,255,255,0.98)",
  bottomNavBorder: "rgba(17,17,20,0.06)",
  tabBarActive: "#1b1b1f",
  tabBarInactive: "#77758b",

  shadowColor: "rgba(17,24,39,0.10)",
  cardShadow: "0 6px 18px rgba(17,24,39,0.10)",
  controlShadow: "0 4px 13px rgba(17,24,39,0.09)",
};

export const darkColors: ThemeColors = {
  background: "#0f0f11",
  surface: "#18181c",
  surfaceSecondary: "#212127",
  surfaceElevated: "#282830",
  card: "#18181c",
  cardSecondary: "#212127",

  text: "#f4f4f6",
  textSecondary: "#b8b7c4",
  textMuted: "#888696",
  white: "#ffffff",

  border: "rgba(255,255,255,0.12)",
  borderSubtle: "rgba(255,255,255,0.07)",
  divider: "rgba(255,255,255,0.09)",

  inputBackground: "#1e1e24",
  inputBorder: "rgba(255,255,255,0.18)",
  placeholder: "#6c6a7a",

  primary: "#f4f4f6",
  primaryText: "#1b1b1f",
  primaryGradient: ["#ffffff", "#e5e5ea"],

  secondary: "#26262e",
  secondaryText: "#f4f4f6",

  success: "#4ade80",
  successBackground: "rgba(34,197,94,0.16)",
  warning: "#fbbf24",
  warningBackground: "rgba(245,158,11,0.18)",
  error: "#f87171",
  errorBackground: "rgba(239,68,68,0.20)",
  errorText: "#fca5a5",

  badge: "rgba(245,158,11,0.22)",
  badgeText: "#fbbf24",
  offer: "#222129",
  subtle: "#1c1c22",
  muted: "#888696",
  overlay: "rgba(0,0,0,0.76)",

  headerBackground: "#0f0f11",
  headerBorder: "rgba(255,255,255,0.08)",
  bottomNavBackground: "rgba(24,24,28,0.96)",
  bottomNavBorder: "rgba(255,255,255,0.10)",
  tabBarActive: "#f4f4f6",
  tabBarInactive: "#888696",

  shadowColor: "rgba(0,0,0,0.45)",
  cardShadow: "0 6px 18px rgba(0,0,0,0.40)",
  controlShadow: "0 4px 13px rgba(0,0,0,0.35)",
};

export const themeColors: Record<ThemeMode, ThemeColors> = {
  light: lightColors,
  dark: darkColors,
};

export const DEFAULT_THEME_MODE: ThemeMode = "light";
