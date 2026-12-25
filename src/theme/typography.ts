import type { TextStyle } from "react-native";
import { fontFamily } from "./tokens";

export const typography = {
  labelXs: { fontFamily, fontSize: 10, lineHeight: 14, fontWeight: "600" },
  caption: { fontFamily, fontSize: 11, lineHeight: 15 },
  metadata: { fontFamily, fontSize: 12, lineHeight: 17 },
  bodySmall: { fontFamily, fontSize: 12, lineHeight: 17 },
  body: { fontFamily, fontSize: 14, lineHeight: 20 },
  bodyLarge: { fontFamily, fontSize: 16, lineHeight: 23 },
  button: { fontFamily, fontSize: 12, lineHeight: 16, fontWeight: "600" },
  cardTitle: { fontFamily, fontSize: 15, lineHeight: 19, fontWeight: "700" },
  sectionTitleSmall: { fontFamily, fontSize: 24, lineHeight: 28, fontWeight: "800" },
  sectionTitleMobile: { fontFamily, fontSize: 30, lineHeight: 32, fontWeight: "800" },
  sectionTitle: { fontFamily, fontSize: 32, lineHeight: 36, fontWeight: "800" },
  sectionTitleLarge: { fontFamily, fontSize: 40, lineHeight: 42, fontWeight: "800" },
  heroMobile: { fontFamily, fontSize: 26, lineHeight: 29, fontWeight: "800" },
  hero: { fontFamily, fontSize: 48, lineHeight: 48, fontWeight: "800" },
  // Compatibility aliases for existing consumers outside the storefront.
  subtitle: { fontFamily, fontSize: 16, lineHeight: 22, fontWeight: "600" },
  title: { fontFamily, fontSize: 22, lineHeight: 28, fontWeight: "700" },
  heading: { fontFamily, fontSize: 32, lineHeight: 36, fontWeight: "800" },
  display: { fontFamily, fontSize: 48, lineHeight: 48, fontWeight: "800" },
} satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;
