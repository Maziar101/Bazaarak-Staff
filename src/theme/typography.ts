import type { TextStyle } from "react-native";
import { fontFamily } from "./tokens";

export const typography = {
  body: { fontFamily, fontSize: 14, lineHeight: 20 },
  sectionTitleSmall: {
    fontFamily,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: "800",
  },
} satisfies Record<string, TextStyle>;
