import { useLanguage } from "@/i18n/provider";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StaffError } from "@/api/http";
import { Icon } from "@/components/icon";
import { Label, styles } from "@/components/ui";
import { Notice, s } from "@/courier/shared";
import { lightColors as colors } from "@/theme/colors";
import type { UseQueryResult } from "@tanstack/react-query";
import type { Page } from "./model";

export function Avatar({
  name,
  index = 0,
  small = false,
}: {
  name?: string | null;
  index?: number;
  small?: boolean;
}) {
  const initials = name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("");
  return (
    <View
      style={[
        u.avatar,
        {
          backgroundColor: [
            "#f3ede6",
            "#e3efea",
            "#eee9f6",
            "#e4edf7",
            "#f7eee1",
            "#f4e3e7",
          ][index % 6],
        },
        small && { width: 34, height: 34 },
      ]}
    >
      {initials ? (
        <Label style={s.strong}>{initials}</Label>
      ) : (
        <Icon name="UserRound" />
      )}
    </View>
  );
}
const palettes = {
  gray: [colors.surfaceSecondary, colors.textSecondary],
  green: [colors.successBackground, colors.success],
  amber: [colors.warningBackground, colors.warning],
  red: [colors.errorBackground, colors.errorText],
  blue: ["#eaf3ff", "#225891"],
};
export function Badge({
  text,
  tone = "gray",
}: {
  text: string;
  tone?: keyof typeof palettes;
}) {
  const [backgroundColor, color] = palettes[tone];
  return (
    <Label
      style={[
        s.badge,
        { backgroundColor, color, maxWidth: "44%", textAlign: "center" },
      ]}
      numberOfLines={2}
    >
      {text}
    </Label>
  );
}

export function Locked({ children }: { children: string }) {
  return (
    <View style={[s.row, u.locked]}>
      <Icon name="Lock" size={14} color={colors.badgeText} />
      <Label
        style={[
          s.small,
          { flexShrink: 1, textAlign: "center", color: colors.badgeText },
        ]}
      >
        {children}
      </Label>
    </View>
  );
}
export function Choices<T extends string>({
  options,
  selected,
  change,
  label,
}: { options: readonly T[]; selected: T; change: (value: T) => void } & {
  label?: (value: T) => string;
}) {
  return (
    <View style={u.choices}>
      {options.map((option) => (
        <Pressable
          key={option}
          accessibilityRole="button"
          accessibilityState={{ selected: option === selected }}
          onPress={() => change(option)}
          style={[u.choice, option === selected && u.current]}
        >
          <Label
            style={[
              s.small,
              option === selected && { fontWeight: "700", color: colors.text },
            ]}
          >
            {label ? label(option) : option}
          </Label>
        </Pressable>
      ))}
    </View>
  );
}

export function Records<T>({
  query,
  offline,
  empty,
  children,
}: {
  query: UseQueryResult<Page<T>>;
  offline: boolean;
  empty: string;
  children: (records: T[]) => React.ReactNode;
}) {
  const { copy } = useLanguage();
  if (offline)
    return (
      <Notice icon="Globe" title={copy.disconnected} hint={copy.refreshData} />
    );
  if (query.isError) {
    const code =
      query.error instanceof StaffError ? query.error.code : "network";
    const message =
      code === "denied"
        ? copy.supportDenied
        : code === "limited"
          ? copy.supportLimited
          : code === "invalid"
            ? copy.invalidResponse
            : copy.loadError;
    return (
      <Notice
        title={message}
        icon={code === "denied" ? "Lock" : "Globe"}
        retry={
          code === "denied" || code === "limited"
            ? undefined
            : () => void query.refetch()
        }
      />
    );
  }
  if (!query.data) return <Notice loading title={copy.loading} />;
  return !query.data.rows.length ? (
    <Notice icon="CircleHelp" title={empty} />
  ) : (
    children(query.data.rows)
  );
}

export function Pager({
  page,
  move,
  more,
}: {
  page: number;
  move: (page: number) => void;
  more: boolean;
}) {
  const { copy, digits } = useLanguage();
  return (
    <View style={[s.row, { justifyContent: "space-between" }]}>
      <Pressable
        onPress={() => move(page - 1)}
        accessibilityRole="button"
        disabled={page === 1}
        style={[s.row, u.touch, page === 1 && u.disabled]}
      >
        <Icon name="ArrowRight" size={15} />
        <Label style={s.strong}>{copy.previous}</Label>
      </Pressable>
      <Label style={s.small}>{copy.page + digits(page)}</Label>
      <Pressable
        onPress={() => move(page + 1)}
        accessibilityRole="button"
        disabled={!more}
        style={[s.row, u.touch, !more && u.disabled]}
      >
        <Label style={s.strong}>{copy.next}</Label>
        <Icon name="ArrowLeft" size={15} />
      </Pressable>
    </View>
  );
}

export function Detail({
  title,
  close,
  children,
  footer,
  tag,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  tag?: React.ReactNode;
}) {
  const { copy, direction } = useLanguage();
  return (
    <Modal
      visible
      animationType="none"
      presentationStyle="fullScreen"
      onRequestClose={close}
    >
      <SafeAreaView style={[styles.screen, { direction }]}>
        <View style={[s.row, u.header]}>
          <Pressable
            accessibilityLabel={copy.back}
            accessibilityRole="button"
            onPress={close}
            style={u.back}
          >
            <Icon name="ArrowRight" />
          </Pressable>
          <Label numberOfLines={1} style={[s.section, s.flex]}>
            {title}
          </Label>
          {tag}
        </View>
        <ScrollView contentContainerStyle={styles.page}>{children}</ScrollView>
        {footer}
      </SafeAreaView>
    </Modal>
  );
}

export const u = StyleSheet.create({
  list: { paddingVertical: 0, paddingHorizontal: 14, gap: 0 },
  line: { minHeight: 72, paddingVertical: 11 },
  rule: { borderTopColor: colors.border, borderTopWidth: 1 },
  avatar: {
    width: 43,
    height: 43,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  locked: {
    backgroundColor: colors.offer,
    padding: 12,
    borderRadius: 14,
    justifyContent: "center",
    gap: 6,
  },
  choices: {
    flexDirection: "row",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 25,
    padding: 3,
  },
  choice: {
    flex: 1,
    minHeight: 42,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  current: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: colors.border,
  },
  touch: { minHeight: 44, paddingHorizontal: 5 },
  disabled: { opacity: 0.38 },
  header: {
    minHeight: 56,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  back: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
});
