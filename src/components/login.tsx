import { persianStyle } from "@/theme/persian";
import { useRef, useState, type ComponentRef } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { lightColors as colors } from "@/theme/colors";
import { Artwork, Brand, Hero, Label, Primary, styles } from "@/components/ui";
import { Icon } from "@/components/icon";
import { login, useSession } from "@/providers/app-providers";
import { messages } from "@/auth/messages";
import { authApi } from "@/auth/auth-api";
import { StaffError } from "@/api/http";

export default function Login() {
  const session = useSession();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [notice, setNotice] = useState("");
  const passRef = useRef<ComponentRef<typeof TextInput>>(null);
  const busy = session.status === "signingIn" || sending;
  const error =
    notice ||
    (!recovery && session.status === "guest" && session.error
      ? messages[session.error]
      : "");

  async function submit() {
    if (busy) return;
    if (!identifier.trim() || (!password && !recovery)) {
      setNotice(
        recovery
          ? "ایمیل خود را وارد کنید."
          : "نام کاربری و رمز عبور را وارد کنید.",
      );
      return;
    }
    setNotice("");
    if (recovery) {
      setSending(true);
      try {
        await authApi.forgotPassword(identifier);
        setSent(true);
      } catch (e) {
        setNotice(
          e instanceof StaffError && e.code !== "rejected"
            ? messages[e.code]
            : "ایمیل معتبری وارد کنید.",
        );
      } finally {
        setSending(false);
      }
    } else {
      setRevealed(false);
      setPassword("");
      await login(identifier, password);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
        >
          <View style={[styles.page, { gap: 20 }]}>
            <Brand />
            <View style={{ marginHorizontal: 5 }}>
              <Hero>
                <Artwork type="both" />
              </Hero>
            </View>
            <View>
              <Label style={styles.title}>
                {recovery ? "بازیابی رمز عبور" : "ورود به حساب همکاران"}
              </Label>
              <Label style={styles.subtitle}>
                {recovery
                  ? "ایمیل حساب بازارک خود را وارد کنید."
                  : "ویژهٔ پیک‌ها و تیم پشتیبانی بازارک"}
              </Label>
            </View>
            <View style={styles.card}>
              {sent ? (
                <Label accessibilityRole="alert">
                  اگر حسابی با این ایمیل وجود داشته باشد، پیوند بازیابی برایتان
                  ارسال می‌شود.
                </Label>
              ) : (
                <>
                  <View style={s.field}>
                    <Label style={s.fieldLabel}>
                      {recovery ? "ایمیل" : "ایمیل یا نام کاربری"}
                    </Label>
                    <View style={s.input}>
                      <Icon
                        name={recovery ? "Mail" : "UserRound"}
                        color={colors.placeholder}
                      />
                      <TextInput
                        testID="identifier"
                        accessibilityLabel="ایمیل یا نام کاربری"
                        style={[s.edit, persianStyle(identifier || "فارسی")]}
                        placeholder={recovery ? "ایمیل" : "ایمیل یا نام کاربری"}
                        placeholderTextColor={colors.placeholder}
                        autoComplete={recovery ? "email" : "username"}
                        keyboardType={recovery ? "email-address" : "default"}
                        autoCorrect={false}
                        autoCapitalize="none"
                        editable={!busy}
                        value={identifier}
                        onChangeText={(v) => {
                          setIdentifier(v);
                          setNotice("");
                        }}
                        returnKeyType={recovery ? "send" : "next"}
                        onSubmitEditing={() =>
                          recovery ? void submit() : passRef.current?.focus()
                        }
                      />
                    </View>
                  </View>
                  {!recovery && (
                    <View style={s.field}>
                      <Label style={s.fieldLabel}>رمز عبور</Label>
                      <View style={s.input}>
                        <Icon name="Lock" color={colors.placeholder} />
                        <TextInput
                          ref={passRef}
                          testID="password"
                          accessibilityLabel="رمز عبور"
                          style={[s.edit, persianStyle(password || "فارسی")]}
                          placeholder="رمز عبور"
                          placeholderTextColor={colors.placeholder}
                          autoComplete="current-password"
                          autoCorrect={false}
                          autoCapitalize="none"
                          editable={!busy}
                          value={password}
                          secureTextEntry={!revealed}
                          onChangeText={(v) => {
                            setPassword(v);
                            setNotice("");
                          }}
                          returnKeyType="go"
                          onSubmitEditing={submit}
                        />
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={
                            revealed ? "پنهان کردن رمز" : "نمایش رمز"
                          }
                          style={s.eye}
                          disabled={busy}
                          onPress={() => setRevealed(!revealed)}
                        >
                          <Icon
                            name={revealed ? "EyeOff" : "Eye"}
                            color={colors.textMuted}
                          />
                        </Pressable>
                      </View>
                    </View>
                  )}
                  {!recovery && (
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={8}
                      disabled={busy}
                      onPress={() => {
                        setRecovery(true);
                        setPassword("");
                        setRevealed(false);
                        setNotice("");
                      }}
                    >
                      <Label style={styles.link}>
                        رمز عبور را فراموش کرده‌اید؟
                      </Label>
                    </Pressable>
                  )}
                  {!!error && (
                    <Label accessibilityRole="alert" style={styles.error}>
                      {error}
                    </Label>
                  )}
                  <Primary
                    label={recovery ? "ارسال پیوند بازیابی" : "ورود به حساب"}
                    busy={busy}
                    onPress={submit}
                  />
                </>
              )}
              {recovery && (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => {
                    setRecovery(false);
                    setSent(false);
                    setNotice("");
                  }}
                >
                  <Label style={[styles.link, { textAlign: "center" }]}>
                    بازگشت به ورود
                  </Label>
                </Pressable>
              )}
            </View>
            <View style={s.language}>
              <Icon name="Globe" size={17} />
              <Label style={s.fieldLabel}>فارسی</Label>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  field: { gap: 6 },
  fieldLabel: { fontWeight: "700", fontSize: 13 },
  input: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 9,
    borderWidth: 1,
    borderRadius: 14,
    borderColor: colors.inputBorder,
    minHeight: 48,
  },
  edit: {
    flex: 1,
    minHeight: 46,
    textAlign: "right",
    fontSize: 15,
    color: colors.text,
    padding: 0,
  },
  eye: {
    width: 44,
    height: 44,
    marginEnd: -11,
    alignItems: "center",
    justifyContent: "center",
  },
  language: {
    flexDirection: "row",
    gap: 7,
    alignItems: "center",
    justifyContent: "center",
  },
});
