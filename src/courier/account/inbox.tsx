import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import {
  useQuery,
  useQueryClient,
  useMutation,
  useIsMutating,
} from "@tanstack/react-query";
import { Icon } from "@/components/icon";
import { Label, styles } from "@/components/ui";
import { lightColors as colors } from "@/theme/colors";
import { useCourier, failure } from "../runtime";
import { digits, Notice, s } from "../shared";
import { pageSize, type Decision } from "./contracts";

function usePage(page: number, poll = false) {
  const { scope, api, ready } = useCourier();
  return useQuery({
    queryKey: [...scope, "notifications", page],
    queryFn: ({ signal }) => api.inbox(page, signal),
    enabled: ready,
    networkMode: "always",
    gcTime: 0,
    staleTime: 15_000,
    refetchInterval: (q) => (poll && !q.state.error ? 60_000 : false),
  });
}
export function Bell({ open }: { open: () => void }) {
  const query = usePage(1, true);
  const unread =
    query.isSuccess &&
    (query.data.unreadCount != null
      ? query.data.unreadCount > 0
      : query.data.notifications.some((n) => n.isRead === false));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="اعلان‌ها"
      hitSlop={5}
      onPress={open}
      style={local.bell}
    >
      <Icon name="Bell" size={20} />
      {unread && <View style={local.dot} />}
    </Pressable>
  );
}
function Link({
  text,
  onPress,
  disabled = false,
  danger = false,
}: {
  text: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      style={[local.action, disabled && { opacity: 0.42 }]}
      onPress={onPress}
    >
      <Label style={[styles.link, danger && { color: colors.errorText }]}>
        {text}
      </Label>
    </Pressable>
  );
}
export function Inbox({ close }: { close: () => void }) {
  const { scope, ready, api, offline } = useCourier();
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState<string>();
  const query = usePage(page, true);
  const data = query.data;
  const key = [...scope, "notifications"];
  const busy = useIsMutating({ mutationKey: key }) > 0;
  const operation = useMutation({
    mutationKey: key,
    mutationFn: api.decide,
    retry: false,
    networkMode: "always",
    gcTime: 0,
    onSettled: async () => {
      await client.invalidateQueries({ queryKey: key });
    },
  });
  const blocked = busy || !ready || !query.isSuccess;
  function decide(input: Decision) {
    if (blocked || client.isMutating({ mutationKey: key })) return;
    setConfirm(undefined);
    operation.mutate(input);
  }
  function move(next: number) {
    setConfirm(undefined);
    operation.reset();
    setPage(next);
  }
  const more =
    data?.totalCount != null
      ? page * pageSize < data.totalCount
      : data?.notifications.length === pageSize;
  return (
    <>
      <View style={s.row}>
        <Pressable
          accessibilityLabel="بازگشت"
          accessibilityRole="button"
          onPress={close}
          style={local.action}
        >
          <Icon name="ArrowRight" />
        </Pressable>
        <Label style={[s.title, s.flex]}>اعلان‌ها</Label>
        {data?.unreadCount != null && (
          <Label style={[s.badge, local.badge]}>
            {digits(data.unreadCount) + " خوانده‌نشده"}
          </Label>
        )}
      </View>
      <View style={s.row}>
        <View style={[s.row, s.flex]} accessibilityState={{ disabled: true }}>
          <Icon name="Lock" size={14} color={colors.muted} />
          <Label style={s.small}>اعلان فشاری غیرفعال</Label>
        </View>
        <Link
          text="خواندن همه"
          disabled={
            blocked ||
            !(
              data?.unreadCount ||
              data?.notifications.some((n) => n.isRead === false)
            )
          }
          onPress={() => decide({ kind: "read-all" })}
        />
      </View>
      {operation.isError && (
        <Label accessibilityRole="alert" style={styles.error}>
          تغییر اعلان تأیید نشد. وضعیت را دوباره بررسی کنید.
        </Label>
      )}
      {offline ? (
        <Notice icon="Globe" title="اتصال اینترنت قطع است" />
      ) : query.isError ? (
        <Notice
          icon="Bell"
          title="اعلان‌ها دریافت نشد"
          hint={failure(query.error)}
          retry={() => void query.refetch()}
        />
      ) : !data ? (
        <Notice loading title="در حال دریافت اعلان‌ها…" />
      ) : !data.notifications.length ? (
        <Notice icon="Bell" title="اعلانی در این صفحه نیست" />
      ) : (
        data.notifications.map((n) => (
          <View key={n.id} style={[styles.card, { gap: 6, paddingBottom: 6 }]}>
            <View style={s.row}>
              <View style={local.circle}>
                <Icon name="Bell" size={16} />
                {n.isRead === false && <View style={local.dot} />}
              </View>
              <Label style={[s.flex, s.strong]}>
                {n.title || "اعلان بازارک"}
              </Label>
            </View>
            {!!(n.message || n.body) && <Label>{n.message || n.body}</Label>}
            {!!n.createdAt && (
              <Label style={s.small}>{digits(n.createdAt)}</Label>
            )}
            {confirm === n.id ? (
              <View style={s.row}>
                <Label style={[s.flex, s.small]}>اعلان حذف شود؟</Label>
                <Link text="انصراف" onPress={() => setConfirm(undefined)} />
                <Link
                  text="تأیید حذف"
                  danger
                  disabled={blocked}
                  onPress={() => decide({ kind: "delete", id: n.id })}
                />
              </View>
            ) : (
              <View style={[s.row, { justifyContent: "space-between" }]}>
                {n.isRead === false ? (
                  <Link
                    text="علامت‌گذاری به‌عنوان خوانده‌شده"
                    disabled={blocked}
                    onPress={() => decide({ kind: "read", id: n.id })}
                  />
                ) : (
                  <Label style={s.small}>{n.isRead ? "خوانده‌شده" : ""}</Label>
                )}
                <Link
                  text="حذف"
                  danger
                  disabled={blocked}
                  onPress={() => setConfirm(n.id)}
                />
              </View>
            )}
          </View>
        ))
      )}
      {(page > 1 || more) && (
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Link
            text="قبلی"
            disabled={busy || page === 1}
            onPress={() => move(page - 1)}
          />
          <Label style={s.small}>{"صفحه " + digits(page)}</Label>
          <Link
            text="بعدی"
            disabled={blocked || !more}
            onPress={() => move(page + 1)}
          />
        </View>
      )}
    </>
  );
}
const local = StyleSheet.create({
  bell: {
    width: 36,
    height: 36,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
  },
  circle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.offer,
  },
  dot: {
    position: "absolute",
    top: 4,
    end: 5,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#e1252c",
    borderWidth: 1,
    borderColor: "white",
  },
  action: { minHeight: 44, justifyContent: "center", paddingHorizontal: 4 },
  badge: { color: colors.success, backgroundColor: colors.successBackground },
});
