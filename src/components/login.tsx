import { useLanguage } from "@/i18n/provider";
import type { Message } from "@/i18n/messages";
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
import { LanguageSelectionSheet } from "./language-selection-sheet";
import { GoogleButton } from "./google-button";
import { login, loginWithGoogle, useSession } from "@/providers/app-providers";
import { messages } from "@/auth/messages";
import { authApi } from "@/auth/auth-api";
import { StaffError } from "@/api/http";

export default function Login() {
  const { copy, direction, align } = useLanguage();
  const session = useSession();
  const [languageOpen, setLanguageOpen] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [notice, setNotice] = useState<Message | "">("");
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
      setNotice(recovery ? "missingEmail" : "missingCredentials");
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
            : "invalidEmail",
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
    <SafeAreaView style={[styles.screen, { direction }]}>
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
                {recovery ? copy.resetPassword : copy.staffLogin}
              </Label>
              <Label style={styles.subtitle}>
                {recovery ? copy.resetHint : copy.staffHint}
              </Label>
            </View>
            <View style={styles.card}>
              {sent ? (
                <Label accessibilityRole="alert">{copy.resetSent}</Label>
              ) : (
                <>
                  <View style={s.field}>
                    <Label style={s.fieldLabel}>
                      {recovery ? copy.email : copy.identifier}
                    </Label>
                    <View style={s.input}>
                      <Icon
                        name={recovery ? "Mail" : "UserRound"}
                        color={colors.placeholder}
                      />
                      <TextInput
                        testID="identifier"
                        accessibilityLabel={
                          recovery ? copy.email : copy.identifier
                        }
                        style={[
                          s.edit,
                          { textAlign: align, writingDirection: direction },
                          persianStyle(identifier || copy.language),
                        ]}
                        placeholder={recovery ? copy.email : copy.identifier}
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
                      <Label style={s.fieldLabel}>{copy.password}</Label>
                      <View style={s.input}>
                        <Icon name="Lock" color={colors.placeholder} />
                        <TextInput
                          ref={passRef}
                          testID="password"
                          accessibilityLabel={copy.password}
                          style={[
                            s.edit,
                            { textAlign: align, writingDirection: direction },
                            persianStyle(password || copy.language),
                          ]}
                          placeholder={copy.password}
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
                            revealed ? copy.hidePassword : copy.showPassword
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
                      <Label style={styles.link}>{copy.forgotPassword}</Label>
                    </Pressable>
                  )}
                  {!!error && (
                    <Label accessibilityRole="alert" style={styles.error}>
                      {copy[error]}
                    </Label>
                  )}
                  <Primary
                    label={recovery ? copy.sendLink : copy.login}
                    busy={busy}
                    onPress={submit}
                  />
                  {!recovery && (
                    <GoogleButton
                      busy={busy}
                      onPress={() => {
                        setNotice("");
                        setRevealed(false);
                        setPassword("");
                        void loginWithGoogle();
                      }}
                    />
                  )}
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
                    {copy.backToLogin}
                  </Label>
                </Pressable>
              )}
            </View>
            <Pressable
              testID="language-selector"
              accessibilityRole="button"
              accessibilityLabel={copy.languageSetting + ", " + copy.language}
              accessibilityState={{ expanded: languageOpen }}
              style={({ pressed }) => [
                s.language,
                pressed && { opacity: 0.75 },
              ]}
              onPress={() => setLanguageOpen(true)}
            >
              <Icon name="Globe" size={17} />
              <Label style={s.fieldLabel}>{copy.language}</Label>
              <Icon name="ChevronDown" size={16} />
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <LanguageSelectionSheet
        visible={languageOpen}
        onClose={() => setLanguageOpen(false)}
      />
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
    minHeight: 44,
    alignSelf: "center",
    paddingHorizontal: 12,
    flexDirection: "row",
    gap: 7,
    alignItems: "center",
    justifyContent: "center",
  },
});
