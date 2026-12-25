import { useLanguage } from "@/i18n/provider";
import type { Message } from "@/i18n/messages";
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
import { Notice, s } from "@/courier/shared";
import { lightColors as colors, fontFamily } from "@/theme/tokens";
import { persianStyle } from "@/theme/persian";
import type { Staff } from "@/auth/auth-api";
import { Badge, Detail, Locked, Pager, Records, u } from "./common";
import { matches, type Order } from "./model";
import { useOrders } from "./runtime";

const names: Record<string, Message> = {
  pending: "pending",
  confirmed: "confirmed",
  processing: "processing",
  preparing: "preparing",
  ready: "readyToShip",
  pending_pickup: "pendingPickup",
  picked_up: "collected",
  delivering: "enRoute",
  shipped: "shipped",
  delivered: "delivered",
  completed: "orderCompleted",
  cancelled: "orderCancelled",
  canceled: "orderCancelled",
  failed: "failed",
  paid: "paid",
  unpaid: "unpaid",
  refunded: "refunded",
};
function useOrderLabels() {
  const { copy, digits } = useLanguage();
  function statusName(key: string, fallback?: string | null) {
    return Object.hasOwn(names, key)
      ? copy[names[key]]
      : fallback || key || copy.unknown;
  }
  function orderTitle(order: Order) {
    return order.number ? copy.orderPrefix + digits(order.number) : copy.order;
  }
  return { statusName, orderTitle };
}
function Status({ order }: { order: Order }) {
  const { statusName } = useOrderLabels();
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
  return <Badge tone={tone} text={statusName(key, order.statusLabel)} />;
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

function OrderDetails({ order }: { order: Order }) {
  const { copy, digits, date, end } = useLanguage();
  const { orderTitle, statusName } = useOrderLabels();
  const fields = [
    [copy.id, order.id],
    [copy.customer, order.customer],
    [copy.store, order.store],
    [copy.createdAt, order.createdAt && date(order.createdAt)],
    [copy.paymentStatus, order.payment && statusName(order.payment)],
    [copy.deliveryStatus, order.delivery && statusName(order.delivery)],
    [copy.courier, order.courier],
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
                style={[s.flex, { textAlign: end, fontSize: 13 }]}
              >
                {v}
              </Label>
            </View>
          ))}
      </View>
      {!!order.items?.length && (
        <>
          <Label style={s.section}>{copy.items}</Label>
          <View style={[styles.card, u.list]}>
            {order.items.map((item, i) => (
              <View key={i} style={[s.row, local.info, i > 0 && u.rule]}>
                <Label style={[s.flex, s.strong]}>{item.title || "—"}</Label>
                {item.quantity != null && (
                  <Label style={s.small}>
                    {copy.quantity + digits(item.quantity)}
                  </Label>
                )}
              </View>
            ))}
          </View>
        </>
      )}
      <Locked>{copy.readOnlyOrder}</Locked>
    </>
  );
}

type Open = (tab: "orders" | "users" | "tickets") => void;
function Dashboard({ name, open }: { name: string; open: Open }) {
  const { copy } = useLanguage();
  return (
    <>
      <Hero>
        <View style={[s.flex, local.greeting]}>
          <Label style={s.small}>{copy.supportDesk}</Label>
          <Label style={s.title} numberOfLines={2}>
            {name ? copy.hello + name.split(/\s+/)[0] : copy.welcome}
          </Label>
          <Label style={s.small}>{copy.supportPrompt}</Label>
        </View>
        <Artwork type="support" />
      </Hero>
      <View style={s.row}>
        {(["orders", "users"] as const).map((key) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={
              key === "orders" ? copy.reviewOrders : copy.userList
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
              {key === "orders" ? copy.orders : copy.users}
            </Label>
            <Label style={s.small}>
              {key === "orders" ? copy.checkOrder : copy.byRole}
            </Label>
          </Pressable>
        ))}
      </View>
      <View style={s.row}>
        <Label style={[s.section, s.flex]}>{copy.recentOrders}</Label>
        <Pressable
          accessibilityRole="button"
          onPress={() => open("orders")}
          hitSlop={8}
          style={s.row}
        >
          <Label style={styles.link}>{copy.viewAll}</Label>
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
  const { copy, direction, align } = useLanguage();
  const [page, setPage] = useState(1);
  const { orderTitle, statusName } = useOrderLabels();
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
            <Label style={s.title}>{copy.orders}</Label>
            <Label style={s.small}>{copy.pageSearch}</Label>
          </View>
          <View style={[s.row, local.search]}>
            <Icon name="Search" color={colors.muted} />
            <TextInput
              value={search}
              onChangeText={find}
              accessibilityLabel={copy.searchOrders}
              placeholder={copy.searchHint}
              placeholderTextColor={colors.muted}
              autoCorrect={false}
              style={[
                s.flex,
                local.input,
                { textAlign: align, writingDirection: direction },
                persianStyle(search || copy.language),
              ]}
            />
            {!!search && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy.clearSearch}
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
                      ? statusName(
                          key,
                          query.data?.rows.find((r) => r.status === key)
                            ?.statusLabel,
                        )
                      : copy.all}
                  </Label>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </>
      )}
      <Records offline={offline} query={query} empty={copy.noOrdersHere}>
        {(rows) => {
          const visible = home
            ? rows.slice(0, 3)
            : rows.filter((row) => matches(row, search, status));
          if (!visible.length)
            return (
              <Notice
                icon="Package"
                title={copy.noMatches}
                hint={copy.changeFilter}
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
          <Locked>{copy.ticketPreview}</Locked>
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
        <Detail title={copy.orderDetails} close={() => select(undefined)}>
          <Records offline={offline} query={query} empty={copy.orderGone}>
            {() =>
              order ? (
                <OrderDetails order={order} />
              ) : (
                <Notice icon="Package" title={copy.orderGone} />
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
