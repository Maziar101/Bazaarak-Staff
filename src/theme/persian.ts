import { Platform, type TextStyle } from "react-native";

/* eslint-disable @typescript-eslint/no-require-imports -- Metro requires static asset paths, including WOFF2. */
export const persianFonts = {
  "IRANYekanX-Regular":
    Platform.OS === "web"
      ? require("../../assets/fonts/IRANYekanX-Regular.woff2")
      : require("../../assets/fonts/IRANYekanX-Regular.ttf"),
  "IRANYekanX-Bold":
    Platform.OS === "web"
      ? require("../../assets/fonts/IRANYekanX-Bold.woff2")
      : require("../../assets/fonts/IRANYekanX-Bold.ttf"),
};
/* eslint-enable @typescript-eslint/no-require-imports */

export function persianStyle(
  value: string,
  weight: TextStyle["fontWeight"] = "normal",
): TextStyle | undefined {
  if (!/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(value)) return;
  // The asset already carries its weight. Avoid synthetic bold on native and web.
  return {
    fontFamily:
      weight === "bold" || Number(weight) >= 600
        ? "IRANYekanX-Bold"
        : "IRANYekanX-Regular",
    fontWeight: "normal",
  };
}
