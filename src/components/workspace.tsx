import { useLanguage } from "@/i18n/provider";
import { WorkspacePage } from "./navigation/workspace-page";
import { ScrollToTop } from "./paged-rows";
import { useRef, type ComponentRef } from "react";
import { Orders } from "@/support/orders";
import { Users } from "@/support/users";
import { Avatar } from "@/support/common";
import { Tickets } from "@/support/tickets";
import { Profile, EditForm } from "@/courier/account/profile";
import { Bell, Inbox } from "@/courier/account/inbox";
import { CourierWorkspace } from "@/courier/workspace";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { type Role, type Staff } from "@/auth/auth-api";
import { useSession, logout } from "@/providers/app-providers";
import { lightColors as colors } from "@/theme/tokens";
import { surfaceShadow } from "@/theme/surface-shadow";
import { Brand, Label, Primary, styles } from "./ui";
import { Icon } from "./icon";

function Account({ user }: { user: Staff }) {
  const { copy, align } = useLanguage();
  return (
    <>
      <Label style={[styles.title, { textAlign: align }]}>
        {copy.myAccount}
      </Label>
      <View style={styles.card}>
        <View style={s.feature}>
          <View style={s.avatar}>
            <Icon name="UserRound" size={26} />
          </View>
          <View style={{ flex: 1 }}>
            <Label style={s.section}>{user.name || copy[user.role]}</Label>
            <Label style={s.meta}>{copy.supportTeam}</Label>
          </View>
        </View>
        <View style={[s.feature, s.rule]}>
          <Icon name="ShieldCheck" color={colors.success} />
          <Label style={s.label}>{copy.sessionOnDevice}</Label>
          <Label style={{ color: colors.success }}>{copy.active}</Label>
        </View>
      </View>
      <Primary label={copy.logout} onPress={logout} />
      <Label style={[s.meta, { textAlign: "center" }]}>
        {copy.localLogout}
      </Label>
    </>
  );
}

export function Workspace({ route }: { route: Role | "account" }) {
  const { copy, direction } = useLanguage();
  const state = useSession();
  const router = useRouter();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const top = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const { tab: param, view } = useLocalSearchParams<{
    tab?: string;
    view?: string;
  }>();
  const supportTab =
    route === "support" &&
    (param === "orders" || param === "users" || param === "tickets")
      ? param
      : "home";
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
      style={[styles.screen, { direction }]}
      edges={
        main ? ["top", "right", "left"] : ["top", "right", "left", "bottom"]
      }
    >
      <View style={s.header}>
        <Brand small />
        <View style={s.separator} />
        <Label style={[s.meta, { fontWeight: "700" }]}>{copy[user.role]}</Label>
        {courier && main && (
          <>
            <View style={{ flex: 1 }} />
            <Bell open={() => router.setParams({ view: "inbox" })} />
          </>
        )}
        {!courier && (
          <>
            <View style={{ flex: 1 }} />
            <Avatar name={user.name} small />
          </>
        )}
      </View>
      <WorkspacePage
        key={JSON.stringify([route, courier ? tab : supportTab, view])}
        list={main && route !== "account" && tab !== "active"}
      >
        <ScrollToTop.Provider value={top}>
          <ScrollView
            ref={scroll}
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
            ) : supportTab === "users" ? (
              <Users userId={user.id} top={top} />
            ) : supportTab === "tickets" ? (
              <Tickets />
            ) : (
              <Orders
                user={user}
                home={supportTab === "home"}
                open={(tab) => router.setParams({ tab })}
                top={top}
              />
            )}
          </ScrollView>
        </ScrollToTop.Provider>
      </WorkspacePage>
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
  avatar: {
    height: 58,
    width: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f3ede6",
  },
});
