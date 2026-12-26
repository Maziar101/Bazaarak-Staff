import { useLanguage } from "@/i18n/provider";
import { persianStyle } from "@/theme/persian";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type TextProps,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { lightColors as colors, layout, radii, spacing } from "@/theme/tokens";
import { typography } from "@/theme/typography";
import { surfaceShadow } from "@/theme/surface-shadow";
import { Icon } from "./icon";

export function Label({ style, children, ...rest }: TextProps) {
  const { direction, align } = useLanguage();
  const base = [
    styles.text,
    { textAlign: align, writingDirection: direction },
    style,
  ];
  const weight = StyleSheet.flatten(style)?.fontWeight;
  const value =
    Array.isArray(children) && children.every((v) => typeof v === "string")
      ? children.join("")
      : children;
  const face =
    typeof value === "string" ? persianStyle(value, weight) : undefined;
  if (face && typeof value === "string" && /[a-z]/i.test(value)) {
    return (
      <Text style={base} {...rest}>
        {value.split(/([a-z][a-z0-9._@-]*)/gi).map((part, index) => (
          <Text key={index} style={persianStyle(part, weight)}>
            {part}
          </Text>
        ))}
      </Text>
    );
  }
  return (
    <Text style={[base, face]} {...rest}>
      {value}
    </Text>
  );
}
export function Brand({ small = false, onDark = false }) {
  const size = small ? 25 : 38;
  return (
    <View style={styles.brand}>
      <Image
        source={require("../../assets/logo.png")}
        tintColor={onDark ? colors.white : undefined}
        style={{ width: size, height: size }}
      />
      <Text
        style={[
          styles.word,
          onDark && { color: colors.white },
          small && { fontSize: 15, letterSpacing: -0.45 },
        ]}
      >
        Bazaarak
      </Text>
    </View>
  );
}
export function Artwork({ type }: { type: "courier" | "support" }) {
  return (
    <View
      testID={type + "-artwork"}
      style={{
        mixBlendMode: type === "support" ? "multiply" : "normal",
        overflow: "hidden",
        width: "48%",
        aspectRatio: 1,
        direction: "ltr",
      }}
    >
      <Image
        source={
          type === "courier"
            ? require("../../assets/staff-login.png")
            : require("../../assets/staff.webp")
        }
        contentFit="contain"
        style={{
          width: "200%",
          height: "100%",
          marginLeft: type === "support" ? "-100%" : 0,
        }}
      />
    </View>
  );
}
export function Hero({ children }: { children: React.ReactNode }) {
  return (
    <LinearGradient
      colors={["#f6efe5", colors.offer]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0.6 }}
      style={styles.hero}
    >
      {children}
    </LinearGradient>
  );
}
export function Primary({
  label,
  onPress,
  busy = false,
  inverse = false,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  inverse?: boolean;
}) {
  const foreground = inverse ? colors.text : colors.white;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={busy}
      accessibilityState={{ busy, disabled: busy }}
      style={({ pressed }) => [
        styles.primary,
        inverse && { backgroundColor: colors.white },
        (pressed || busy) && { opacity: 0.7 },
      ]}
      onPress={onPress}
    >
      {busy ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <>
          <Label style={{ fontWeight: "700", color: foreground }}>
            {label}
          </Label>
          <Icon name="ArrowLeft" color={foreground} />
        </>
      )}
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  text: {
    ...typography.body,
    color: colors.text,

    lineHeight: 23,
  },
  brand: {
    flexDirection: "row",
    direction: "ltr",
    gap: 5,
    justifyContent: "center",
    alignItems: "center",
  },
  word: {
    fontWeight: "700",
    color: colors.text,
    fontSize: 25,
    letterSpacing: -0.85,
  },
  hero: {
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  primary: {
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: "#29292c",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.md,
    flexDirection: "row",
    ...surfaceShadow("0 6px 13px rgba(19,20,28,.14)"),
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    borderColor: colors.border,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    ...surfaceShadow(colors.cardShadow),
  },
  page: {
    width: "100%",
    maxWidth: 510,
    alignSelf: "center",
    paddingHorizontal: layout.phoneGutter,
    paddingVertical: spacing.lg,
    gap: spacing.lg,
  },
  title: {
    ...typography.sectionTitleSmall,
    lineHeight: 38,
    textAlign: "center",
  },
  subtitle: { color: colors.textMuted, textAlign: "center" },
  link: { fontSize: 13, fontWeight: "600", color: "#575274" },
  error: {
    fontSize: 13,
    color: colors.errorText,
    backgroundColor: colors.errorBackground,
    padding: 10,
    borderRadius: radii.sm,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 16,
    backgroundColor: "white",
  },
});
