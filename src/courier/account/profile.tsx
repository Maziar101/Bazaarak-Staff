import { useLanguage } from "@/i18n/provider";
import type { Message } from "@/i18n/messages";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Image } from "expo-image";
import {
  useMutation,
  useQueryClient,
  useIsMutating,
} from "@tanstack/react-query";
import { logout } from "@/providers/app-providers";
import { Icon, type IconName } from "@/components/icon";
import { Hero, Label, styles } from "@/components/ui";
import { lightColors as colors } from "@/theme/colors";
import { fontFamily } from "@/theme/tokens";
import { persianStyle } from "@/theme/persian";
import { useAccount, failure } from "../runtime";
import { s } from "../shared";
import {
  changes,
  fields,
  type Details,
  type Draft,
  type Editor,
  type Field,
} from "./contracts";

const labels: Record<Field, Message> = {
  fullName: "fullName",
  phone: "phoneNumber",
  city: "city",
  dateOfBirth: "birthDate",
  avatarUrl: "avatarUrl",
  vehicleType: "vehicleType",
  vehicleModel: "model",
  vehicleColor: "color",
  vehicleYear: "year",
  vehiclePlate: "plate",
  vehicleImageUrl: "vehicleUrl",
};
function Status({ value }: { value: Details["identity"] }) {
  const { copy } = useLanguage();
  const verified =
    value === true || value === "verified" || value === "approved";
  const text = verified
    ? copy.verified
    : value === false || value === "unverified"
      ? copy.unverified
      : value === "pending"
        ? copy.underReview
        : value === "rejected"
          ? copy.rejected
          : value || copy.unknown;
  return (
    <Label style={[s.badge, verified ? local.verified : local.unknown]}>
      {text}
    </Label>
  );
}
function Row({
  icon,
  label,
  children,
  border = true,
}: {
  icon: IconName;
  label: string;
  children: React.ReactNode;
  border?: boolean;
}) {
  return (
    <View style={[s.row, local.row, border && local.border]}>
      <Icon name={icon} color={colors.muted} />
      <Label style={[s.flex, s.small]}>{label}</Label>
      <View style={{ maxWidth: "60%" }}>{children}</View>
    </View>
  );
}
function Photo({ url, name }: { url?: string | null; name?: string }) {
  const [failed, setFailed] = useState<string>();
  if (url && /^https:\/\//i.test(url) && failed !== url)
    return (
      <Image
        source={{ uri: url }}
        cachePolicy="none"
        style={name ? local.avatar : local.vehicle}
        onError={() => setFailed(url)}
      />
    );
  return name ? (
    <View style={local.avatar}>
      <Label style={s.section}>
        {name
          .split(/\s+/)
          .slice(0, 2)
          .map((n) => n[0])
          .join("")}
      </Label>
    </View>
  ) : (
    <View style={local.vehicle}>
      <Icon name="Compass" size={26} />
    </View>
  );
}
function Edit({ label, onPress }: { label: string; onPress: () => void }) {
  const { copy } = useLanguage();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={local.edit}
    >
      <Icon name="Edit" size={15} />
      <Label style={styles.link}>{copy.edit}</Label>
    </Pressable>
  );
}
function ProfileNotice() {
  const { copy } = useLanguage();
  const { offline, profileError, details, reloadProfile } = useAccount();
  if (offline) return <Label style={styles.error}>{copy.offlineEdit}</Label>;
  if (profileError)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copy.retryProfile}
        onPress={() => void reloadProfile()}
        style={[s.row, local.notice]}
      >
        <Label style={[s.small, s.flex]}>{copy[failure(profileError)]}</Label>
        <Label style={styles.link}>{copy.retry}</Label>
      </Pressable>
    );
  if (!details)
    return <Label style={styles.subtitle}>{copy.loadingAccount}</Label>;
  return null;
}
export function Profile({
  name,
  edit,
}: {
  name: string;
  edit: (editor: Editor) => void;
}) {
  const { copy, digits } = useLanguage();
  const { details: p, profile } = useAccount();
  const title = p?.fullName || name || copy.courier;
  const metrics = [
    [copy.successful, p?.delivered],
    [copy.onTime, p?.onTime],
    [copy.successRate, p?.success],
  ] as const;
  const model = [p?.vehicleType, p?.vehicleModel, p?.vehicleColor]
    .filter(Boolean)
    .join(" ");
  return (
    <>
      <View style={s.row}>
        <Label style={[s.title, s.flex]}>{copy.myAccount}</Label>
        <Edit label={copy.editProfile} onPress={() => edit("profile")} />
      </View>
      <Hero>
        <View style={s.flex}>
          <View style={[s.row, { padding: 16 }]}>
            <Photo name={title} url={p?.avatarUrl} />
            <View style={s.flex}>
              <Label style={s.section}>{title}</Label>
              <Label style={s.small}>
                {[
                  profile?.kind === "store"
                    ? copy.storeCourier + (profile.storeName || copy.store)
                    : profile?.kind === "platform"
                      ? copy.platformCourier
                      : copy.courier,
                  p?.courierCode && copy.code + digits(p.courierCode),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Label>
            </View>
            {p?.rating != null && (
              <View style={local.rating}>
                <Icon name="Star" color={colors.warning} size={15} />
                <Label style={s.strong}>{digits(p.rating)}</Label>
              </View>
            )}
          </View>
          <View style={[s.row, local.border, { paddingVertical: 12, gap: 0 }]}>
            {metrics.map(([key, value], i) => (
              <View
                key={key}
                style={[
                  s.flex,
                  { alignItems: "center" },
                  i > 0 && local.divider,
                ]}
              >
                <Label style={s.section}>{digits(value)}</Label>
                <Label style={s.small}>{key}</Label>
              </View>
            ))}
          </View>
        </View>
      </Hero>
      <ProfileNotice />
      <Label style={s.section}>{copy.personalInfo}</Label>
      <View style={[styles.card, { paddingVertical: 0, gap: 0 }]}>
        <Row icon="Compass" label={copy.city} border={false}>
          <Label style={s.strong}>{p?.city || "—"}</Label>
        </Row>
        <Row icon="Phone" label={copy.phone}>
          <Label style={[s.strong, { writingDirection: "ltr" }]}>
            {p?.phone || "—"}
          </Label>
        </Row>
        <Row icon="ShieldCheck" label={copy.documents}>
          <Status value={p?.identity} />
        </Row>
      </View>
      <View style={s.row}>
        <Label style={[s.section, s.flex]}>{copy.vehicle}</Label>
        <Edit label={copy.editVehicle} onPress={() => edit("vehicle")} />
      </View>
      <View style={[styles.card, s.row, { padding: 13 }]}>
        <Photo url={p?.vehicleImageUrl} />
        <View style={s.flex}>
          <Label style={s.strong}>{model || "—"}</Label>
          <Label style={s.small}>
            {[p?.vehicleYear && digits(p.vehicleYear), p?.vehiclePlate]
              .filter(Boolean)
              .join(" · ")}
          </Label>
        </View>
        <Status value={p?.vehicleCheck} />
      </View>
      <Pressable
        style={local.logout}
        accessibilityRole="button"
        onPress={logout}
      >
        <Icon name="ArrowRight" color={colors.errorText} />
        <Label style={[s.strong, { color: colors.errorText }]}>
          {copy.logout}
        </Label>
      </Pressable>
    </>
  );
}

function display(key: Field, value?: string | null) {
  return key === "dateOfBirth" ? (value?.slice(0, 10) ?? "") : (value ?? "");
}
export function EditForm({
  editor,
  close,
}: {
  editor: Editor;
  close: () => void;
}) {
  const { copy, digits, direction, align } = useLanguage();
  const { details, profileError, ready, api, scope, reloadProfile } =
    useAccount();
  const [draft, setDraft] = useState<Draft>({});
  const client = useQueryClient();
  const key = [...scope, "edit"];
  const busy = useIsMutating({ mutationKey: key }) > 0;
  const enabled = !!details && ready && !profileError && !busy;
  const save = useMutation({
    mutationKey: key,
    networkMode: "always",
    retry: false,
    gcTime: 0,
    mutationFn: async () => {
      if (!details) throw new Error();
      try {
        await api.save(editor, details, draft);
      } finally {
        await reloadProfile();
      }
    },
  });
  let valid = false;
  let invalid = false;
  try {
    valid =
      !!details && Object.keys(changes(editor, details, draft)).length > 0;
  } catch {
    invalid = true;
  }
  return (
    <>
      <View style={s.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.back}
          hitSlop={12}
          onPress={close}
          disabled={busy}
        >
          <Icon name="ArrowRight" size={22} />
        </Pressable>
        <Label style={s.title}>
          {editor === "profile" ? copy.editProfile : copy.editVehicle}
        </Label>
      </View>
      <ProfileNotice />
      <View style={styles.card}>
        {fields[editor].map((field) => {
          const initial = display(field, details?.[field]);
          const value =
            draft[field] ??
            (field === "dateOfBirth" ? digits(initial) : initial);
          const url = field.endsWith("Url");
          const ltr =
            url ||
            field === "phone" ||
            field === "dateOfBirth" ||
            field === "vehicleYear";
          return (
            <View key={field} style={{ gap: 5 }}>
              <Label style={s.strong}>{copy[labels[field]]}</Label>
              <TextInput
                testID={field}
                accessibilityLabel={copy[labels[field]]}
                value={value}
                onChangeText={(value) => {
                  save.reset();
                  setDraft((old) => ({ ...old, [field]: value }));
                }}
                editable={enabled}
                placeholder={
                  url
                    ? "https://…"
                    : field === "dateOfBirth"
                      ? copy.isoHint
                      : "—"
                }
                keyboardType={
                  url
                    ? "url"
                    : field === "phone"
                      ? "phone-pad"
                      : field === "vehicleYear"
                        ? "number-pad"
                        : "default"
                }
                autoCapitalize="none"
                autoCorrect={false}
                placeholderTextColor={colors.muted}
                style={[
                  local.input,
                  { textAlign: align, writingDirection: direction },
                  !enabled && { backgroundColor: colors.surfaceSecondary },
                  ltr && { textAlign: "left", writingDirection: "ltr" },
                  persianStyle(
                    value ||
                      (field === "dateOfBirth"
                        ? copy.isoHint
                        : ltr
                          ? ""
                          : copy.language),
                  ),
                ]}
              />
            </View>
          );
        })}
      </View>
      {invalid && (
        <Label style={styles.error}>
          {editor === "profile" ? copy.checkProfile : copy.checkUrl}
        </Label>
      )}
      {save.isError && <Label style={styles.error}>{copy.saveFailed}</Label>}
      <Pressable
        accessibilityRole="button"
        disabled={!enabled || !valid}
        accessibilityState={{ disabled: !enabled || !valid, busy }}
        onPress={() => {
          if (!client.isMutating({ mutationKey: key }))
            save.mutate(undefined, { onSuccess: close });
        }}
        style={[styles.primary, (!enabled || !valid) && { opacity: 0.45 }]}
      >
        <Label style={[s.strong, { color: "white" }]}>
          {busy ? copy.saving : copy.save}
        </Label>
        <Icon name="Check" color="white" />
      </Pressable>
    </>
  );
}
const local = StyleSheet.create({
  edit: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    minHeight: 38,
    borderRadius: 22,
    backgroundColor: colors.surfaceSecondary,
  },
  rating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.warningBackground,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 18,
  },
  avatar: {
    height: 58,
    width: 58,
    borderRadius: 29,
    backgroundColor: "#e3edf6",
    alignItems: "center",
    justifyContent: "center",
  },
  vehicle: {
    height: 58,
    width: 58,
    borderRadius: 15,
    backgroundColor: colors.offer,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { minHeight: 50 },
  border: { borderTopColor: colors.divider, borderTopWidth: 1 },
  divider: { borderStartWidth: 1, borderStartColor: colors.divider },
  verified: {
    color: colors.success,
    backgroundColor: colors.successBackground,
  },
  unknown: { color: colors.muted, backgroundColor: colors.surfaceSecondary },
  notice: {
    padding: 10,
    borderRadius: 13,
    backgroundColor: colors.surfaceSecondary,
  },
  logout: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: 14,
    minHeight: 46,
    paddingHorizontal: 12,

    fontFamily,
    fontSize: 15,
    color: colors.text,
  },
});
