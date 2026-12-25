import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Icon } from "@/components/icon";
import { Artwork, Hero, Label, styles } from "@/components/ui";
import { digits, Notice, s } from "@/courier/shared";
import { lightColors as colors, fontFamily } from "@/theme/tokens";
import { persianStyle } from "@/theme/persian";
import type { Staff } from "@/auth/auth-api";
import { Badge, Detail, Locked, Pager, Records, u } from "./common";
import { matches, type Order } from "./model";
import { useOrders } from "./runtime";

const names: Record<string, string> = {
  pending: "در انتظار",
  confirmed: "تأیید شده",
  processing: "در حال پردازش",
  preparing: "در حال آماده‌سازی",
  ready: "آماده ارسال",
  pending_pickup: "در انتظار دریافت",
  picked_up: "دریافت شده",
  delivering: "در مسیر",
  shipped: "ارسال شده",
  delivered: "تحویل شد",
  completed: "تکمیل شد",
  cancelled: "لغو شد",
  canceled: "لغو شد",
  failed: "ناموفق",
  paid: "پرداخت شد",
  unpaid: "پرداخت نشده",
  refunded: "بازپرداخت شد",
};
function statusName(key: string) {
  return Object.hasOwn(names, key) ? names[key] : key;
}
function Status({ order }: { order: Order }) {
  const key = order.status;
  const tone = ["delivered", "completed"].includes(key)
    ? "green"
    : ["cancelled", "canceled", "failed"].includes(key)
      ? "red"
      : ["delivering", "shipped", "picked_up"].includes(key)
        ? "blue"
        : [
              "pending",
              "confirmed",
              "processing",
              "preparing",
              "pending_pickup",
            ].includes(key)
          ? "amber"
          : "gray";
  return (
    <Badge
      tone={tone}
      text={order.statusLabel || statusName(key) || "نامشخص"}
    />
  );
}
function OrderImage({ url }: { url?: string | null }) {
  const [failed, setFailed] = useState<string>();
  if (url && /^https:\/\//i.test(url) && failed !== url)
    return (
      <Image
        source={{ uri: url }}
        cachePolicy="none"
        style={local.image}
        onError={() => setFailed(url)}
      />
    );
  return (
    <View style={local.image}>
      <Icon name="Package" size={21} />
    </View>
  );
}
function orderTitle(order: Order) {
  return order.number ? "سفارش " + digits(order.number) : "سفارش";
}
function OrderDetails({ order }: { order: Order }) {
  const fields = [
    ["شناسه", order.id],
    ["مشتری", order.customer],
    ["فروشگاه", order.store],
    ["تاریخ ثبت", order.createdAt],
    ["وضعیت پرداخت", order.payment && statusName(order.payment)],
    ["وضعیت ارسال", order.delivery && statusName(order.delivery)],
    ["پیک", order.courier],
  ];
  return (
    <>
      <View style={s.row}>
        <OrderImage url={order.storeImage} />
        <Label style={[s.section, s.flex]}>{orderTitle(order)}</Label>
        <Status order={order} />
      </View>
      <View style={[styles.card, u.list]}>
        {fields
          .filter(([, v]) => v)
          .map(([k, v], i) => (
            <View key={k} style={[s.row, local.info, i > 0 && u.rule]}>
              <Label style={s.small}>{k}</Label>
              <Label
                selectable
                style={[s.flex, { textAlign: "left", fontSize: 13 }]}
              >
                {v}
              </Label>
            </View>
          ))}
      </View>
      {!!order.items?.length && (
        <>
          <Label style={s.section}>اقلام سفارش</Label>
          <View style={[styles.card, u.list]}>
            {order.items.map((item, i) => (
              <View key={i} style={[s.row, local.info, i > 0 && u.rule]}>
                <Label style={[s.flex, s.strong]}>{item.title || "—"}</Label>
                {item.quantity != null && (
                  <Label style={s.small}>
                    {"تعداد " + digits(item.quantity)}
                  </Label>
                )}
              </View>
            ))}
          </View>
        </>
      )}
      <Locked>
        فقط اطلاعات فهرست سفارش‌ها نمایش داده می‌شود. تغییر سفارش غیرفعال است.
      </Locked>
    </>
  );
}

type Open = (tab: "orders" | "users" | "tickets") => void;
function Dashboard({ name, open }: { name: string; open: Open }) {
  return (
    <>
      <Hero>
        <View style={[s.flex, local.greeting]}>
          <Label style={s.small}>میز پشتیبانی</Label>
          <Label style={s.title} numberOfLines={2}>
            {name ? "سلام، " + name.split(/\s+/)[0] : "خوش آمدید"}
          </Label>
          <Label style={s.small}>
            کدام سفارش‌ها امروز نیاز به پیگیری دارند؟
          </Label>
        </View>
        <Artwork type="support" />
      </Hero>
      <View style={s.row}>
        {(["orders", "users"] as const).map((key) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={
              key === "orders" ? "بررسی سفارش‌ها" : "فهرست کاربران"
            }
            onPress={() => open(key)}
            style={[s.flex, styles.card, local.shortcut]}
          >
            <View style={s.row}>
              <View style={local.tile}>
                <Icon name={key === "orders" ? "Package" : "Users"} />
              </View>
              <View style={s.flex} />
              <Icon name="ArrowLeft" size={15} color={colors.muted} />
            </View>
            <Label style={s.section}>
              {key === "orders" ? "سفارش‌ها" : "کاربران"}
            </Label>
            <Label style={s.small}>
              {key === "orders" ? "بررسی وضعیت سفارش" : "مشاهده بر اساس نقش"}
            </Label>
          </Pressable>
        ))}
      </View>
      <View style={s.row}>
        <Label style={[s.section, s.flex]}>سفارش‌های اخیر</Label>
        <Pressable
          accessibilityRole="button"
          onPress={() => open("orders")}
          hitSlop={8}
          style={s.row}
        >
          <Label style={styles.link}>مشاهده همه</Label>
          <Icon name="ArrowLeft" size={15} />
        </Pressable>
      </View>
    </>
  );
}

export function Orders({
  user,
  home,
  open,
  top,
}: {
  user: Staff;
  home: boolean;
  open: Open;
  top: () => void;
}) {
  const [page, setPage] = useState(1);
  const [search, find] = useState("");
  const [status, choose] = useState("");
  const [selected, select] = useState<string>();
  const { query, offline } = useOrders(user.id, page);
  const order = query.data?.rows.find((row) => row.id === selected);
  const statuses = [
    ...new Set(["", ...(query.data?.rows.map((r) => r.status) || []), status]),
  ];
  return (
    <>
      {home ? (
        <Dashboard name={user.name} open={open} />
      ) : (
        <>
          <View>
            <Label style={s.title}>سفارش‌ها</Label>
            <Label style={s.small}>جست‌وجو و فیلتر در صفحه فعلی</Label>
          </View>
          <View style={[s.row, local.search]}>
            <Icon name="Search" color={colors.muted} />
            <TextInput
              value={search}
              onChangeText={find}
              accessibilityLabel="جست‌وجوی سفارش"
              placeholder="شماره سفارش، مشتری یا فروشگاه"
              placeholderTextColor={colors.muted}
              autoCorrect={false}
              style={[s.flex, local.input, persianStyle(search || "فارسی")]}
            />
            {!!search && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="پاک کردن جست‌وجو"
                hitSlop={10}
                onPress={() => find("")}
              >
                <Icon name="X" />
              </Pressable>
            )}
          </View>
          {statuses.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 7 }}
            >
              {statuses.map((key) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: key === status }}
                  key={key}
                  onPress={() => choose(key)}
                  style={[local.filter, key === status && local.chosen]}
                >
                  <Label
                    style={[
                      s.small,
                      key === status && { color: "white", fontWeight: "700" },
                    ]}
                  >
                    {key
                      ? query.data?.rows.find((r) => r.status === key)
                          ?.statusLabel || statusName(key)
                      : "همه"}
                  </Label>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </>
      )}
      <Records offline={offline} query={query} empty="سفارشی در این صفحه نیست">
        {(rows) => {
          const visible = home
            ? rows.slice(0, 3)
            : rows.filter((row) => matches(row, search, status));
          if (!visible.length)
            return (
              <Notice
                icon="Package"
                title="سفارشی با این فیلتر پیدا نشد"
                hint="فیلتر یا صفحه را تغییر دهید."
              />
            );
          return (
            <View style={[styles.card, u.list]}>
              {visible.map((row, i) => (
                <Pressable
                  key={row.id}
                  accessibilityRole="button"
                  accessibilityLabel={orderTitle(row)}
                  onPress={() => select(row.id)}
                  style={[s.row, u.line, i > 0 && u.rule]}
                >
                  <OrderImage url={row.storeImage} />
                  <View style={s.flex}>
                    <Label style={s.strong} numberOfLines={1}>
                      {orderTitle(row)}
                    </Label>
                    <Label style={s.small} numberOfLines={1}>
                      {[row.customer, row.store].filter(Boolean).join(" · ") ||
                        row.id}
                    </Label>
                  </View>
                  <Status order={row} />
                </Pressable>
              ))}
            </View>
          );
        }}
      </Records>
      {home ? (
        <Pressable accessibilityRole="button" onPress={() => open("tickets")}>
          <Locked>تیکت‌ها در حالت پیش‌نمایش هستند.</Locked>
        </Pressable>
      ) : (
        (page > 1 || query.isSuccess) && (
          <Pager
            page={page}
            more={!offline && query.isSuccess && query.data.more}
            move={(n) => {
              setPage(n);
              top();
            }}
          />
        )
      )}
      {selected && (
        <Detail title="جزئیات سفارش" close={() => select(undefined)}>
          <Records
            offline={offline}
            query={query}
            empty="سفارش دیگر در این صفحه نیست"
          >
            {() =>
              order ? (
                <OrderDetails order={order} />
              ) : (
                <Notice icon="Package" title="سفارش دیگر در این صفحه نیست" />
              )
            }
          </Records>
        </Detail>
      )}
    </>
  );
}

const local = StyleSheet.create({
  greeting: { paddingHorizontal: 16, paddingVertical: 20, gap: 5 },
  shortcut: { padding: 14, gap: 3 },
  tile: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
    marginBottom: 6,
  },
  image: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.offer,
    alignItems: "center",
    justifyContent: "center",
  },
  info: { minHeight: 49, paddingVertical: 8, justifyContent: "space-between" },
  search: {
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: 15,
    paddingHorizontal: 12,
  },
  input: {
    minHeight: 46,
    textAlign: "right",
    fontFamily,
    fontSize: 14,
    color: colors.text,
  },
  filter: {
    borderRadius: 24,
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 11,
    backgroundColor: colors.surfaceSecondary,
  },
  chosen: { backgroundColor: "#29292c" },
});
