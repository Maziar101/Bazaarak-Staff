import { useFonts } from "expo-font";
import { persianFonts } from "@/theme/persian";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View } from "react-native";
import {
  AppProviders,
  logout,
  retry,
  useSession,
} from "@/providers/app-providers";
import { Brand, Label, Primary, styles } from "@/components/ui";
import { messages } from "@/auth/messages";

import { CourierProvider } from "@/courier/runtime";

function Routes() {
  const state = useSession();
  if (state.status === "checking") {
    return (
      <View style={styles.center}>
        <Brand />
        <ActivityIndicator color="#242423" />
      </View>
    );
  }
  if (state.status === "locked") {
    return (
      <View style={styles.center}>
        <Brand />
        <Label style={styles.subtitle}>{messages[state.error]}</Label>
        <View style={{ width: "100%", maxWidth: 360, gap: 16 }}>
          {state.error !== "storage" && (
            <Primary label="تلاش دوباره" onPress={retry} />
          )}
          <Primary label="خروج از حساب" onPress={logout} />
        </View>
      </View>
    );
  }
  const role = state.status === "active" ? state.user.role : null;
  const routes = (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "none",
        title: "Bazaarak Staff",
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Protected guard={role === "courier"}>
        <Stack.Screen name="courier" />
      </Stack.Protected>
      <Stack.Protected guard={role === "support"}>
        <Stack.Screen name="support" />
      </Stack.Protected>
      <Stack.Protected guard={role !== null}>
        <Stack.Screen name="account" />
      </Stack.Protected>
    </Stack>
  );
  return state.status === "active" && role === "courier" ? (
    <CourierProvider key={state.user.id} userId={state.user.id}>
      {routes}
    </CourierProvider>
  ) : (
    routes
  );
}
export default function RootLayout() {
  const [loaded, error] = useFonts(persianFonts);
  if (!loaded && !error)
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  return (
    <AppProviders>
      <StatusBar style="dark" />
      <Routes />
    </AppProviders>
  );
}
