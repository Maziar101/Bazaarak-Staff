import { useLanguage } from "@/i18n/provider";
import type { Message } from "@/i18n/messages";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Icon, type IconName } from "@/components/icon";
import { Label, styles } from "@/components/ui";
import { lightColors as colors } from "@/theme/colors";
import type { Leg } from "./model";

export function Notice({
  icon = "Compass",
  title,
  hint,
  retry,
  loading = false,
}: {
  icon?: IconName;
  title: string;
  hint?: string;
  retry?: () => void;
  loading?: boolean;
}) {
  const { copy } = useLanguage();
  return (
    <View style={[styles.card, s.notice]} accessibilityLiveRegion="polite">
      <View style={s.medallion}>
        {loading ? (
          <ActivityIndicator color={colors.text} />
        ) : (
          <Icon name={icon} size={24} />
        )}
      </View>
      <Label style={[s.strong, { textAlign: "center" }]}>{title}</Label>
      {hint && <Label style={[s.small, { textAlign: "center" }]}>{hint}</Label>}
      {retry && (
        <Pressable accessibilityRole="button" onPress={retry} style={s.retry}>
          <Label style={styles.link}>{copy.retry}</Label>
        </Pressable>
      )}
    </View>
  );
}
export function ActionButton({
  label,
  onPress,
  disabled,
  primary = false,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.action,
        primary && s.primary,
        (disabled || pressed) && { opacity: 0.48 },
      ]}
    >
      <Label style={[s.strong, primary && { color: "white" }]}>{label}</Label>
      {primary && <Icon name="Check" color="white" size={16} />}
    </Pressable>
  );
}
const statusLabels: Record<string, Message> = {
  pending_pickup: "pendingPickup",
  picked_up: "pickedUp",
  delivering: "delivering",
  delivered: "delivered",
  cancelled: "orderCancelled",
  completed: "orderCompleted",
};
export function Summary({
  leg,
  history = false,
}: {
  leg: Leg;
  history?: boolean;
}) {
  const { copy, digits } = useLanguage();
  const number = leg.orderNumber
    ? copy.orderPrefix + digits(leg.orderNumber)
    : "";
  const distance =
    leg.distanceKm == null ? "" : digits(leg.distanceKm) + copy.km;
  const done = ["delivered", "completed"].includes(leg.status);
  const cancelled = leg.status === "cancelled";
  return (
    <View style={s.row}>
      <View style={s.icon}>
        <Icon name="Package" size={24} />
      </View>
      <View style={s.flex}>
        <Label style={s.strong} numberOfLines={2}>
          {leg.storeName || number || copy.order}
        </Label>
        <Label style={s.small}>
          {[leg.storeName && number, history ? distance : leg.customerName]
            .filter(Boolean)
            .join("  ·  ") ||
            (!history && !leg.status ? copy.deliveryOffer : "")}
        </Label>
      </View>
      {history ? (
        <Label
          style={[
            s.badge,
            {
              color: done
                ? colors.success
                : cancelled
                  ? colors.errorText
                  : colors.warning,
              backgroundColor: done
                ? colors.successBackground
                : cancelled
                  ? colors.errorBackground
                  : colors.warningBackground,
            },
          ]}
        >
          {Object.hasOwn(statusLabels, leg.status)
            ? copy[statusLabels[leg.status]]
            : leg.statusLabel || "—"}
        </Label>
      ) : distance ? (
        <Label style={s.strong}>{distance}</Label>
      ) : null}
    </View>
  );
}

export const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  section: { fontSize: 18, fontWeight: "700", lineHeight: 30 },
  title: { ...styles.title, textAlign: "auto" },
  strong: { fontSize: 14, fontWeight: "700" },
  small: { color: colors.muted, fontSize: 12, lineHeight: 21 },
  badge: {
    fontWeight: "600",
    fontSize: 11,
    lineHeight: 19,
    borderRadius: 18,
    paddingVertical: 4,
    paddingHorizontal: 9,
    overflow: "hidden",
  },
  icon: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: colors.offer,
    alignItems: "center",
    justifyContent: "center",
  },
  notice: { paddingVertical: 26, alignItems: "center", gap: 6 },
  medallion: {
    backgroundColor: "#f6f1e9",
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  retry: {
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: 24,
    justifyContent: "center",
    paddingHorizontal: 30,
    minHeight: 44,
    marginTop: 8,
  },
  action: {
    flex: 1,
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    gap: 6,
    borderColor: colors.divider,
    borderWidth: 1,
  },
  primary: { backgroundColor: "#29292c", borderColor: "#29292c" },
});
