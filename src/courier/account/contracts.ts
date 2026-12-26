import { z } from "zod";
import { StaffError, type Operation } from "../../api/http.ts";
import { parse, profileSchema, messageSchema } from "../model.ts";
import type { Send } from "../api.ts";

const text = z.string().trim().nullish();
const count = z.number().int().nonnegative().nullish();
const decimal = z.union([
  z.number().refine((n) => Math.abs(n) <= Number.MAX_SAFE_INTEGER),
  z.string().regex(/^-?\d+(?:\.\d+)?$/),
]);
const amount = decimal.nullish();
const moneyFields = { currency: text, currencyCode: text };
const transaction = z.object({
  id: z.union([z.string(), z.number().int().transform(String)]).nullish(),
  title: text,
  type: text,
  typeLabel: text,
  description: text,
  amount: decimal,
  createdAt: text,
  date: text,
  ...moneyFields,
});
const daily = z
  .object({
    date: text,
    label: text,
    day: z.union([z.string(), z.number().int().transform(String)]).nullish(),
    amount,
    income: amount,
    ...moneyFields,
  })
  .refine(
    (d) => (d.date || d.label || d.day) && (d.amount ?? d.income) != null,
  );
const totals = z.object({
  total: amount,
  totalIncome: amount,
  today: amount,
  todayIncome: amount,
  balance: amount,
  walletBalance: amount,
  completedOrders: count,
  averagePerOrder: amount,
  ...moneyFields,
});
export const incomeSchema = totals
  .extend({
    summary: totals.nullish(),
    wallet: z.object({ balance: amount, ...moneyFields }).nullish(),
    daily: z.array(daily).nullish(),
    chart: z.array(daily).nullish(),
    transactions: z.array(transaction).nullish(),
    recentTransactions: z.array(transaction).nullish(),
  })
  .transform((data) => {
    const summary = data.summary ?? data;
    return {
      total:
        summary.totalIncome ?? summary.total ?? data.totalIncome ?? data.total,
      today:
        summary.todayIncome ?? summary.today ?? data.todayIncome ?? data.today,
      balance:
        data.wallet?.balance ??
        summary.walletBalance ??
        summary.balance ??
        data.walletBalance ??
        data.balance,
      walletCurrency:
        data.wallet?.currencyCode ||
        data.wallet?.currency ||
        data.currencyCode ||
        data.currency,
      responseCurrency: data.currencyCode || data.currency,
      currency:
        summary.currencyCode ||
        summary.currency ||
        data.currencyCode ||
        data.currency,
      completed: summary.completedOrders ?? data.completedOrders,
      average: summary.averagePerOrder ?? data.averagePerOrder,
      daily: data.daily ?? data.chart,
      transactions: data.transactions ?? data.recentTransactions,
    };
  })
  .refine((v) =>
    [v.total, v.today, v.balance, v.daily, v.transactions].some(
      (field) => field != null,
    ),
  );
export type Income = z.output<typeof incomeSchema>;
export type Period = "7d" | "30d";

const vehicle = {
  vehicleType: text,
  vehiclePlate: text,
  vehicleModel: text,
  vehicleColor: text,
  vehicleYear: z
    .union([z.string(), z.number().int().transform(String)])
    .nullish(),
  vehicleImageUrl: text,
};
const verification = z.union([z.boolean(), z.string().trim().min(1)]).nullish();
const details = z.object({
  fullName: text,
  phone: text,
  city: text,
  avatarUrl: text,
  dateOfBirth: text,
  courierCode: z
    .union([z.string(), z.number().int().transform(String)])
    .nullish(),
  ...vehicle,
  vehicle: z.object(vehicle).nullish(),
  documentsVerified: verification,
  documentsStatus: verification,
  verificationStatus: verification,
  vehicleVerified: verification,
  vehicleStatus: verification,
  rating: amount,
});
const stats = z.object({
  delivered: count,
  completedOrders: count,
  successfulDeliveries: count,
  onTimeRate: amount,
  successRate: amount,
  rating: amount,
});
const profileResponse = details
  .extend({ profile: details.nullish(), stats: stats.nullish() })
  .transform((data) => {
    const p = data.profile ?? data;
    const v = p.vehicle ?? data.vehicle;
    return {
      ...p,
      ...v,
      vehicleType: v?.vehicleType ?? p.vehicleType ?? data.vehicleType,
      vehiclePlate: v?.vehiclePlate ?? p.vehiclePlate ?? data.vehiclePlate,
      vehicleModel: v?.vehicleModel ?? p.vehicleModel ?? data.vehicleModel,
      vehicleYear: v?.vehicleYear ?? p.vehicleYear ?? data.vehicleYear,
      vehicleImageUrl:
        v?.vehicleImageUrl ?? p.vehicleImageUrl ?? data.vehicleImageUrl,
      vehicleColor: v?.vehicleColor ?? p.vehicleColor ?? data.vehicleColor,
      identity:
        p.documentsStatus ?? p.documentsVerified ?? p.verificationStatus,
      vehicleCheck: p.vehicleStatus ?? p.vehicleVerified,
      rating: p.rating ?? data.stats?.rating,
      delivered:
        data.stats?.successfulDeliveries ??
        data.stats?.delivered ??
        data.stats?.completedOrders,
      onTime: data.stats?.onTimeRate,
      success: data.stats?.successRate,
    };
  });
export type Details = z.output<typeof profileResponse>;
export function readProfile(raw: unknown) {
  // Profile fields and delivery authorization are independent. Missing scope
  // must never grant permission to accept offers or advance a delivery.
  let access;
  let readOnlyId;
  try {
    const profile = parse(profileSchema, raw);
    if (profile.kind === "readOnly") readOnlyId = profile.profileId;
    else access = profile;
  } catch (e) {
    if (!(e instanceof StaffError)) throw e;
  }
  const result = profileResponse.safeParse(raw);
  const info =
    result.success &&
    Object.entries(result.data).some(
      ([field, v]) =>
        field !== "vehicle" &&
        field !== "profile" &&
        field !== "stats" &&
        v != null,
    )
      ? result.data
      : undefined;
  if (!access && !info) throw new StaffError("invalid");
  return { access, info, readOnlyId };
}

export const fields = {
  profile: ["fullName", "phone", "city", "dateOfBirth", "avatarUrl"],
  vehicle: [
    "vehicleType",
    "vehicleModel",
    "vehicleColor",
    "vehicleYear",
    "vehiclePlate",
    "vehicleImageUrl",
  ],
} as const;
export type Editor = keyof typeof fields;
export type Field = (typeof fields)[Editor][number];
export type Draft = Partial<Record<Field, string>>;
const latinDigits = (s: string) =>
  s.replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) % 16));
export function changes(editor: Editor, initial: Details, draft: Draft) {
  const body: Record<string, string | null> = {};
  for (const field of fields[editor]) {
    const input = draft[field];
    if (input == null) continue;
    let value = input.trim();
    if (value === (initial[field] ?? "")) continue;
    if (field === "fullName" && !value) throw new StaffError("invalid");
    if (field === "phone" || field === "dateOfBirth" || field === "vehicleYear")
      value = latinDigits(value);
    if (value && field === "dateOfBirth") {
      if (value === initial.dateOfBirth?.slice(0, 10)) continue;
      if (
        !z.iso.date().safeParse(value).success ||
        value > new Date().toISOString().slice(0, 10)
      )
        throw new StaffError("invalid");
      value += "T00:00:00.000Z";
    }
    if (value && (field === "avatarUrl" || field === "vehicleImageUrl")) {
      const url = z.url({ protocol: /^https$/ }).safeParse(value);
      if (!url.success || new URL(value).username || new URL(value).password)
        throw new StaffError("invalid");
    }
    if (value !== (initial[field] ?? "")) body[field] = value || null;
  }
  return body;
}

const guid = z.string().guid();
const item = z
  .object({
    id: guid,
    title: text,
    message: text,
    body: text,
    createdAt: text,
    isRead: z.boolean().nullish(),
  })
  .refine((n) => !!(n.title || n.message || n.body));
export const inboxSchema = z
  .object({
    notifications: z.array(item),
    unreadCount: count,
    totalCount: count,
  })
  .refine(
    (d) =>
      new Set(d.notifications.map((n) => n.id)).size === d.notifications.length,
  );
export const pageSize = 20;
export type Decision =
  { kind: "read-all" } | { kind: "read" | "delete"; id: string };
const root = "user/notifications";
export function inboxCommand(decision: Decision): [string, Operation] {
  if (decision.kind === "read-all")
    return [root + "/read-all", { method: "PUT" }];
  if (decision.kind !== "read" && decision.kind !== "delete")
    throw new StaffError("invalid");
  const id = parse(guid, decision.id);
  return decision.kind === "read"
    ? [root + "/" + id + "/read", { method: "PUT" }]
    : [root + "/" + id, { method: "DELETE" }];
}
export function accountApi(send: Send) {
  async function write(path: string, options: Operation) {
    const raw = await send(path, options);
    if (parse(messageSchema, raw)?.error) throw new StaffError("rejected");
  }
  return {
    income: async (period: Period, signal: AbortSignal) =>
      parse(
        incomeSchema,
        await send("courier/income", { signal, query: { period } }),
      ),
    inbox: async (page: number, signal: AbortSignal) =>
      parse(
        inboxSchema,
        await send(root, { signal, query: { page, pageSize } }),
      ),
    decide: (decision: Decision) => write(...inboxCommand(decision)),
    save: async (editor: Editor, initial: Details, draft: Draft) => {
      const body = changes(editor, initial, draft);
      if (!Object.keys(body).length) throw new StaffError("invalid");
      await write("courier/" + editor, { method: "PUT", body });
      return body;
    },
  };
}
