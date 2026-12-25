import { Profile, EditForm } from "@/courier/account/profile";
import { Bell, Inbox } from "@/courier/account/inbox";
import { CourierWorkspace, type Tab } from "@/courier/workspace";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { type Role, type Staff } from "@/auth/auth-api";
import { useSession, logout } from "@/providers/app-providers";
import { layout, lightColors as colors } from "@/theme/tokens";
import { surfaceShadow } from "@/theme/surface-shadow";
import { Artwork, Brand, Hero, Label, Primary, styles } from "./ui";
import { Icon, type IconName } from "./icon";

const roles = { courier: "پیک", support: "پشتیبانی" };
const features: Record<Role, [IconName, string][]> = {
  courier: [
    ["Radar", "پیشنهادها"],
    ["Package", "سفارش‌ها"],
    ["Wallet", "درآمد"],
  ],
  support: [
    ["Package", "سفارش‌ها"],
    ["Users", "کاربران"],
    ["MessageCircle", "تیکت‌ها"],
  ],
};

function Navigation({
  role,
  account,
  tab,
}: {
  role: Role;
  account: boolean;
  tab: Tab;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const items: [IconName, string][] = [
    ["House", "خانه"],
    ...features[role],
    ["UserRound", "حساب"],
  ];
  return (
    <View
      style={[
        s.nav,
        {
          marginBottom: Math.max(
            layout.bottomNavigationInset,
            insets.bottom + 8,
          ),
        },
      ]}
    >
      {items.map(([name, label]) => {
        const isAccount = name === "UserRound";
        const target =
          name === "Wallet"
            ? "income"
            : name === "Radar"
              ? "offers"
              : name === "Package"
                ? "orders"
                : "home";
        const available =
          isAccount ||
          name === "House" ||
          (role === "courier" && target !== "home");
        const selected =
          available &&
          (account
            ? isAccount
            : !isAccount && target === (tab === "active" ? "orders" : tab));
        return (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected, disabled: !available }}
            disabled={!available || (selected && tab !== "active")}
            onPress={() =>
              router.replace(
                isAccount
                  ? "/account"
                  : role === "courier"
                    ? target === "home"
                      ? "/courier"
                      : { pathname: "/courier", params: { tab: target } }
                    : "/support",
              )
            }
            style={[s.tab, selected && { flex: 1.35 }]}
          >
            <View style={[s.tabContent, selected && s.selected]}>
              <Icon
                name={name}
                size={17}
                color={
                  selected
                    ? colors.text
                    : available
                      ? colors.tabBarInactive
                      : "#b9b8c2"
                }
              />
              {selected && <Label style={s.tabLabel}>{label}</Label>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function Home({ user }: { user: Staff }) {
  return (
    <>
      <Hero>
        <View
          style={{
            flex: 1,
            paddingHorizontal: 16,
            paddingVertical: 20,
            gap: 5,
          }}
        >
          <Label style={s.meta}>میز پشتیبانی</Label>
          <Label
            numberOfLines={2}
            style={[styles.title, { textAlign: "right" }]}
          >
            {user.name ? "سلام، " + user.name.split(/\s+/)[0] : "خوش آمدید"}
          </Label>
          <View style={s.confirmed}>
            <Icon name="ShieldCheck" color={colors.success} size={16} />
            <Label style={{ fontSize: 12, color: colors.success }}>
              ورود موفق
            </Label>
          </View>
        </View>
        <Artwork type={user.role} />
      </Hero>
      <Label style={s.section}>بخش‌های پشتیبانی</Label>
      <View style={[styles.card, { gap: 0, paddingVertical: 4 }]}>
        {features[user.role].map(([icon, label], i) => (
          <View key={icon} style={[s.feature, i > 0 && s.rule]}>
            <View style={s.tile}>
              <Icon name={icon} size={20} />
            </View>
            <Label style={s.label}>{label}</Label>
            <Label style={s.meta}>غیرفعال</Label>
            <Icon name="Lock" size={15} color={colors.muted} />
          </View>
        ))}
      </View>
      <Label style={[s.meta, { textAlign: "center" }]}>
        در این نسخه فقط ورود و مدیریت نشست فعال است.
      </Label>
    </>
  );
}

function Account({ user }: { user: Staff }) {
  return (
    <>
      <Label style={[styles.title, { textAlign: "right" }]}>حساب من</Label>
      <View style={styles.card}>
        <View style={s.feature}>
          <View style={s.avatar}>
            <Icon name="UserRound" size={26} />
          </View>
          <View style={{ flex: 1 }}>
            <Label style={s.section}>{user.name || roles[user.role]}</Label>
            <Label style={s.meta}>{roles[user.role]} بازارک</Label>
          </View>
        </View>
        <View style={[s.feature, s.rule]}>
          <Icon name="ShieldCheck" color={colors.success} />
          <Label style={s.label}>نشست این دستگاه</Label>
          <Label style={{ color: colors.success }}>فعال</Label>
        </View>
      </View>
      <Primary label="خروج از حساب" onPress={logout} />
      <Label style={[s.meta, { textAlign: "center" }]}>
        خروج فقط روی همین دستگاه انجام می‌شود.
      </Label>
    </>
  );
}

export function Workspace({ route }: { route: Role | "account" }) {
  const state = useSession();
  const router = useRouter();
  const { tab: param, view } = useLocalSearchParams<{
    tab?: string;
    view?: string;
  }>();
  const tab =
    route === "courier" &&
    (param === "income" ||
      param === "active" ||
      param === "orders" ||
      param === "offers")
      ? param
      : "home";
  if (
    state.status !== "active" ||
    (route !== "account" && route !== state.user.role)
  )
    return null;
  const { user } = state;
  const courier = user.role === "courier";
  const close = () => router.setParams({ view: "" });
  const inbox = courier && view === "inbox";
  const editor =
    courier && route === "account" && (view === "profile" || view === "vehicle")
      ? view
      : null;
  const main = !editor && !inbox;
  return (
    <SafeAreaView
      style={styles.screen}
      edges={
        main ? ["top", "right", "left"] : ["top", "right", "left", "bottom"]
      }
    >
      <View style={s.header}>
        <Brand small />
        <View style={s.separator} />
        <Label style={[s.meta, { fontWeight: "700" }]}>
          {roles[user.role]}
        </Label>
        {courier && main && (
          <>
            <View style={{ flex: 1 }} />
            <Bell open={() => router.setParams({ view: "inbox" })} />
          </>
        )}
      </View>
      <ScrollView
        key={tab + (view || "")}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.page}
      >
        {inbox ? (
          <Inbox close={close} />
        ) : route === "account" && courier ? (
          editor ? (
            <EditForm editor={editor} close={close} />
          ) : (
            <Profile
              name={user.name}
              edit={(view) => router.setParams({ view })}
            />
          )
        ) : route === "account" ? (
          <Account user={user} />
        ) : route === "courier" ? (
          <CourierWorkspace name={user.name} tab={tab} />
        ) : (
          <Home user={user} />
        )}
      </ScrollView>
      {main && (
        <Navigation tab={tab} role={user.role} account={route === "account"} />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  header: {
    height: 53,
    paddingHorizontal: 17,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "white",
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    ...surfaceShadow("0 4px 11px rgba(17,24,39,0.04)"),
  },
  separator: { height: 16, width: 1, backgroundColor: colors.divider },
  confirmed: {
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: colors.successBackground,
    borderRadius: 18,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  section: { fontSize: 18, fontWeight: "700", lineHeight: 30 },
  feature: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    minHeight: 70,
  },
  label: { fontSize: 14, fontWeight: "700", flex: 1 },
  meta: { fontSize: 12, color: colors.muted },
  rule: { borderTopColor: colors.border, borderTopWidth: 1 },
  tile: {
    width: 39,
    height: 39,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 20,
  },
  avatar: {
    height: 58,
    width: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f3ede6",
  },
  nav: {
    flexDirection: "row",
    marginHorizontal: 5,
    marginTop: 10,
    paddingHorizontal: 7,
    height: layout.bottomNavigationHeight,
    backgroundColor: colors.bottomNavBackground,
    borderWidth: 1,
    borderColor: colors.bottomNavBorder,
    borderRadius: 25,
    ...surfaceShadow("0 2px 12px rgba(17,24,39,0.16)"),
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: layout.minTouchTarget,
  },
  tabContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 40,
  },
  selected: {
    paddingHorizontal: 12,
    borderRadius: 24,
    borderColor: "white",
    borderWidth: 1,
    backgroundColor: "#f3ede6",
    ...surfaceShadow("0 2px 6px rgba(58,45,34,.22)"),
  },
  tabLabel: { fontSize: 11, lineHeight: 18, fontWeight: "600" },
});
