import { useLanguage } from "@/i18n/provider";
import type { Message } from "@/i18n/messages";
import { PagedRows } from "@/components/paged-rows";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "@/components/icon";
import { Label, Primary, styles } from "@/components/ui";
import { lightColors as colors } from "@/theme/colors";
import { filters, stages, nextStage, type Filter, type Leg } from "./model";
import { useCourier, useHistory, failure } from "./runtime";
import { DeliveryMap } from "./map";
import { ActionButton, Notice, s, Summary } from "./shared";

const filterLabels = {
  all: "all",
  active: "active",
  completed: "completed",
  cancelled: "cancelled",
} as const;
export function History({ open }: { open: () => void }) {
  const { copy, digits } = useLanguage();
  const [filter, select] = useState<Filter>("all");
  const { offline, mission } = useCourier();
  const history = useHistory(filter);
  const stats = history.data?.stats;
  return (
    <>
      <View>
        <Label style={s.title}>{copy.myOrders}</Label>
        {stats && (
          <Label style={s.small}>
            {[
              stats.total != null &&
                digits(stats.total) +
                  (stats.total === 1 ? copy.singleOrder : copy.orderCount),
              stats.completed != null &&
                digits(stats.completed) + copy.completeCount,
            ]
              .filter(Boolean)
              .join("  ·  ")}
          </Label>
        )}
      </View>
      <View style={local.filters}>
        {filters.map((key) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: filter === key }}
            style={[local.filter, key === filter && local.selected]}
            key={key}
            onPress={() => select(key)}
          >
            <Label style={[s.small, key === filter && s.strong]}>
              {copy[filterLabels[key]]}
            </Label>
          </Pressable>
        ))}
      </View>
      {offline ? (
        <Notice
          icon="Globe"
          title={copy.disconnected}
          hint={copy.refreshOrders}
        />
      ) : history.isError ? (
        <Notice
          icon="Package"
          title={copy.ordersError}
          hint={copy[failure(history.error)]}
          retry={() => void history.refetch()}
        />
      ) : !history.data ? (
        <Notice loading title={copy.loadingOrders} />
      ) : history.data.orders.length === 0 ? (
        <Notice icon="Package" title={copy.emptyOrders} />
      ) : (
        <PagedRows key={filter} rows={history.data.orders}>
          {(rows) => (
            <View style={[styles.card, { paddingVertical: 0, gap: 0 }]}>
              {rows.map((leg, i) => {
                const active = mission?.id === leg.id;
                return (
                  <Pressable
                    key={leg.id}
                    disabled={!active}
                    onPress={open}
                    accessibilityRole={active ? "button" : undefined}
                    style={[{ paddingVertical: 14 }, i > 0 && local.border]}
                  >
                    <Summary leg={leg} history />
                    {active && (
                      <Label style={styles.link}>{copy.viewDelivery}</Label>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </PagedRows>
      )}
    </>
  );
}
const labels: Message[] = ["pickup", "startDelivery", "deliver"];
export function Steps({ leg }: { leg?: Leg }) {
  const { copy, digits } = useLanguage();
  const current = leg ? stages.findIndex((stage) => stage === leg.status) : -1;
  return (
    <>
      <Label style={s.section}>{copy.deliverySteps}</Label>
      <View style={styles.card}>
        {labels.map((label, i) => {
          const done = current > i;
          const next = i === current && nextStage(leg!.status, leg!.nextStatus);
          return (
            <View style={s.row} key={copy[label]}>
              <View
                style={[
                  local.step,
                  done
                    ? { backgroundColor: colors.successBackground }
                    : next
                      ? { backgroundColor: "#29292c" }
                      : null,
                ]}
              >
                {done ? (
                  <Icon name="Check" color={colors.success} />
                ) : (
                  <Label
                    style={{
                      color: next ? "white" : colors.muted,
                      fontWeight: "700",
                    }}
                  >
                    {digits(i + 1)}
                  </Label>
                )}
              </View>
              <Label
                style={[
                  s.flex,
                  done || next ? s.strong : { color: colors.muted },
                ]}
              >
                {copy[label]}
              </Label>
              {done ? (
                <Label style={[s.badge, local.success]}>{copy.done}</Label>
              ) : next ? (
                <Label style={[s.badge, local.next]}>{copy.nextStep}</Label>
              ) : null}
            </View>
          );
        })}
      </View>
    </>
  );
}

export function Delivery({ leg }: { leg: Leg }) {
  const { copy } = useLanguage();
  const { act, canAct, busy } = useCourier();
  const [confirm, setConfirm] = useState(false);
  const next = nextStage(leg.status, leg.nextStatus);
  const current = stages.findIndex((stage) => stage === leg.status);
  return (
    <>
      <DeliveryMap legs={[leg]} active />
      <View style={styles.card}>
        <Summary leg={leg} />
      </View>
      <Steps leg={leg} />
      {next && canAct ? (
        confirm && next === "delivered" ? (
          <View style={styles.card}>
            <Label style={s.strong}>{copy.deliveryPrompt}</Label>
            <View style={s.row}>
              <ActionButton
                label={copy.confirmDelivery}
                primary
                disabled={busy}
                onPress={() => {
                  setConfirm(false);
                  void act({ kind: "advance", leg, next });
                }}
              />
              <ActionButton
                label={copy.back}
                disabled={busy}
                onPress={() => setConfirm(false)}
              />
            </View>
          </View>
        ) : (
          <Primary
            label={copy[labels[current]]}
            onPress={() =>
              next === "delivered"
                ? setConfirm(true)
                : void act({ kind: "advance", leg, next })
            }
          />
        )
      ) : (
        !next && (
          <Label style={styles.subtitle}>
            {leg.status === "delivered" ? copy.deliverySaved : copy.stepUnknown}
          </Label>
        )
      )}
    </>
  );
}
const local = StyleSheet.create({
  filters: {
    flexDirection: "row",
    backgroundColor: colors.surfaceSecondary,
    padding: 3,
    borderRadius: 26,
  },
  filter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    borderRadius: 23,
  },
  selected: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: colors.border,
  },
  border: { borderTopColor: colors.border, borderTopWidth: 1 },
  step: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
  },
  success: { color: colors.success, backgroundColor: colors.successBackground },
  next: { color: colors.warning, backgroundColor: colors.warningBackground },
});
