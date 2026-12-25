import { useLanguage } from "@/i18n/provider";
import { PagedRows } from "@/components/paged-rows";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Icon } from "@/components/icon";
import { Label, styles } from "@/components/ui";
import { lightColors as colors } from "@/theme/colors";
import { useAccount, failure } from "../runtime";
import { Notice, s } from "../shared";
import type { Income, Period } from "./contracts";

function Chart({ income }: { income: Income }) {
  const { amount, date } = useLanguage();
  const rows = income.daily;
  if (!rows?.length) return null;
  const units = new Set(
    rows.map((d) => d.currencyCode || d.currency || income.responseCurrency),
  );
  const values = rows.map((d) => Number(d.amount ?? d.income));
  const highest = Math.max(...values);
  const comparable =
    units.size === 1 &&
    highest > 0 &&
    values.every((v) => Number.isFinite(v) && v >= 0);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator
      contentContainerStyle={local.chart}
    >
      {rows.map((d, i) => (
        <View key={i} style={local.column}>
          <Label style={local.caption}>
            {amount(
              d.amount ?? d.income,
              d.currencyCode || d.currency || income.responseCurrency,
            )}
          </Label>
          {comparable && (
            <View style={local.barSlot}>
              <View
                style={[
                  local.bar,
                  {
                    height: (76 * values[i]) / highest,
                    backgroundColor:
                      values[i] === highest ? colors.text : "#eee5d9",
                  },
                ]}
              />
            </View>
          )}
          <Label style={local.caption}>
            {date(d.date || d.label || d.day, true)}
          </Label>
        </View>
      ))}
    </ScrollView>
  );
}
function Transactions({ data }: { data: Income }) {
  const { copy, amount, date } = useLanguage();
  if (!data.transactions)
    return <Notice icon="CreditCard" title={copy.unavailableTransactions} />;
  if (!data.transactions.length)
    return <Notice icon="CreditCard" title={copy.noTransactions} />;
  return (
    <PagedRows rows={data.transactions}>
      {(rows) => (
        <View style={[styles.card, { paddingVertical: 0, gap: 0 }]}>
          {rows.map((transaction, i) => (
            <View
              key={transaction.id || i}
              style={[s.row, local.transaction, i > 0 && local.border]}
            >
              <View style={local.icon}>
                <Icon name="CreditCard" color={colors.success} />
              </View>
              <View style={s.flex}>
                <Label style={s.strong}>
                  {transaction.title ||
                    transaction.typeLabel ||
                    transaction.type ||
                    copy.transaction}
                </Label>
                {!!transaction.description && (
                  <Label style={s.small}>{transaction.description}</Label>
                )}
                {!!(transaction.createdAt || transaction.date) && (
                  <Label style={s.small}>
                    {date(transaction.createdAt || transaction.date)}
                  </Label>
                )}
              </View>
              <Label style={[s.strong, { maxWidth: "45%" }]}>
                {amount(
                  transaction.amount,
                  transaction.currencyCode ||
                    transaction.currency ||
                    data.responseCurrency,
                )}
              </Label>
            </View>
          ))}
        </View>
      )}
    </PagedRows>
  );
}
export function Earnings() {
  const { copy, digits, amount } = useLanguage();
  const [period, choose] = useState<Period>("7d");
  const { api, ready, offline, scope } = useAccount();
  const query = useQuery({
    queryKey: [...scope, "income", period],
    queryFn: ({ signal }) => api.income(period, signal),
    enabled: ready,
    staleTime: 15_000,
    refetchInterval: (q) => (q.state.error ? false : 60_000),
  });
  const data = query.isSuccess && !offline ? query.data : undefined;
  const currency = data?.currency;
  return (
    <>
      <View style={s.row}>
        <Label style={[s.title, s.flex]}>{copy.myEarnings}</Label>
        <View accessibilityState={{ disabled: true }} style={local.disabled}>
          <Icon name="Lock" color={colors.muted} size={14} />
          <Label style={s.small}>{copy.withdraw}</Label>
        </View>
      </View>
      <View style={local.filter}>
        {(["7d", "30d"] as const).map((p) => (
          <Pressable
            key={p}
            accessibilityRole="button"
            accessibilityState={{ selected: period === p }}
            onPress={() => choose(p)}
            style={[local.pill, period === p && local.selected]}
          >
            <Label style={period === p ? s.strong : s.small}>
              {p === "7d" ? copy.sevenDays : copy.thirtyDays}
            </Label>
          </Pressable>
        ))}
      </View>
      <View style={styles.card}>
        <View style={s.row}>
          <View style={s.flex}>
            <Label style={s.small}>
              {period === "7d" ? copy.weekEarnings : copy.monthEarnings}
            </Label>
            <Label style={s.title}>{amount(data?.total, currency)}</Label>
          </View>
          <View style={{ maxWidth: "46%" }}>
            <Label style={s.small}>{copy.todayEarnings}</Label>
            <Label style={s.section}>{amount(data?.today, currency)}</Label>
          </View>
        </View>
        {data && <Chart income={data} />}
        {data && !data.responseCurrency && (
          <Label style={s.small}>{copy.missingCurrency}</Label>
        )}
        {(data?.completed != null || data?.average != null) && (
          <View style={[s.row, local.border, { paddingTop: 12 }]}>
            <Label style={[s.small, s.flex]}>
              {data.completed != null
                ? digits(data.completed) +
                  (data.completed === 1
                    ? copy.singleCompleted
                    : copy.completedOrders)
                : ""}
            </Label>
            {data.average != null && (
              <Label style={s.strong}>
                {copy.average + amount(data.average, currency)}
              </Label>
            )}
          </View>
        )}
        <View style={[s.row, local.border, { paddingTop: 12 }]}>
          <Icon name="Wallet" />
          <Label style={[s.small, s.flex]}>{copy.balance}</Label>
          <Label style={s.strong}>
            {amount(data?.balance, data?.walletCurrency)}
          </Label>
        </View>
      </View>
      <Label style={s.section}>{copy.recentTransactions}</Label>
      {offline ? (
        <Notice icon="Globe" title={copy.disconnected} />
      ) : query.isError ? (
        <Notice
          icon="Wallet"
          title={copy.incomeError}
          hint={copy[failure(query.error)]}
          retry={() => void query.refetch()}
        />
      ) : !data ? (
        <Notice loading title={copy.loadingIncome} />
      ) : (
        <Transactions key={period} data={data} />
      )}
    </>
  );
}
const local = StyleSheet.create({
  filter: {
    backgroundColor: colors.surfaceSecondary,
    flexDirection: "row",
    padding: 4,
    borderRadius: 26,
  },
  pill: {
    flex: 1,
    borderRadius: 23,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  selected: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: colors.border,
  },
  chart: {
    flexGrow: 1,
    justifyContent: "space-between",
    gap: 4,
    paddingVertical: 6,
  },
  column: { minWidth: 40, gap: 6, alignItems: "center" },
  barSlot: { height: 76, justifyContent: "flex-end" },
  bar: { width: 24, borderRadius: 7 },
  caption: {
    fontSize: 11,
    lineHeight: 19,
    color: colors.muted,
    fontWeight: "600",
  },
  disabled: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 22,
    paddingHorizontal: 13,
    paddingVertical: 5,
    backgroundColor: colors.surfaceSecondary,
  },
  transaction: { paddingVertical: 14 },
  border: { borderTopColor: colors.border, borderTopWidth: 1 },
  icon: {
    alignItems: "center",
    justifyContent: "center",
    height: 40,
    width: 40,
    borderRadius: 20,
    backgroundColor: colors.successBackground,
  },
});
