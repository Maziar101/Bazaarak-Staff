import { PagedRows } from "@/components/paged-rows";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "@/components/icon";
import { Label, Primary, styles } from "@/components/ui";
import { lightColors as colors } from "@/theme/colors";
import { filters, stages, nextStage, type Filter, type Leg } from "./model";
import { useCourier, useHistory, failure } from "./runtime";
import { DeliveryMap } from "./map";
import { ActionButton, digits, Notice, s, Summary } from "./shared";

const filterLabels = {
  all: "همه",
  active: "فعال",
  completed: "تکمیل‌شده",
  cancelled: "لغوشده",
};
export function History({ open }: { open: () => void }) {
  const [filter, select] = useState<Filter>("all");
  const { offline, mission } = useCourier();
  const history = useHistory(filter);
  const stats = history.data?.stats;
  return (
    <>
      <View>
        <Label style={s.title}>سفارش‌های من</Label>
        {stats && (
          <Label style={s.small}>
            {[
              stats.total != null && digits(stats.total) + " سفارش",
              stats.completed != null && digits(stats.completed) + " تکمیل‌شده",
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
              {filterLabels[key]}
            </Label>
          </Pressable>
        ))}
      </View>
      {offline ? (
        <Notice
          icon="Globe"
          title="اتصال اینترنت قطع است"
          hint="پس از اتصال، سفارش‌ها به‌روز می‌شوند."
        />
      ) : history.isError ? (
        <Notice
          icon="Package"
          title="سفارش‌ها دریافت نشد"
          hint={failure(history.error)}
          retry={() => void history.refetch()}
        />
      ) : !history.data ? (
        <Notice loading title="در حال دریافت سفارش‌ها…" />
      ) : history.data.orders.length === 0 ? (
        <Notice icon="Package" title="سفارشی در این بخش نیست" />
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
                      <Label style={styles.link}>مشاهده ارسال فعال</Label>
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
const labels = ["دریافت از فروشگاه", "شروع حرکت به مقصد", "تحویل به مشتری"];
export function Steps({ leg }: { leg?: Leg }) {
  const current = leg ? stages.findIndex((stage) => stage === leg.status) : -1;
  return (
    <>
      <Label style={s.section}>مراحل ارسال</Label>
      <View style={styles.card}>
        {labels.map((label, i) => {
          const done = current > i;
          const next = i === current && nextStage(leg!.status, leg!.nextStatus);
          return (
            <View style={s.row} key={label}>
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
                {label}
              </Label>
              {done ? (
                <Label style={[s.badge, local.success]}>انجام شد</Label>
              ) : next ? (
                <Label style={[s.badge, local.next]}>مرحله بعد</Label>
              ) : null}
            </View>
          );
        })}
      </View>
    </>
  );
}

export function Delivery({ leg }: { leg: Leg }) {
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
            <Label style={s.strong}>سفارش را به مشتری تحویل دادید؟</Label>
            <View style={s.row}>
              <ActionButton
                label="تأیید تحویل"
                primary
                disabled={busy}
                onPress={() => {
                  setConfirm(false);
                  void act({ kind: "advance", leg, next });
                }}
              />
              <ActionButton
                label="بازگشت"
                disabled={busy}
                onPress={() => setConfirm(false)}
              />
            </View>
          </View>
        ) : (
          <Primary
            label={labels[current]}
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
            {leg.status === "delivered"
              ? "تحویل ثبت شد."
              : "مرحله بعدی قابل تأیید نیست."}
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
