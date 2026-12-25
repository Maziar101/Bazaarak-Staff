import { z } from "zod";
import { StaffError, type Operation } from "../api/http.ts";

const text = z.string().trim().nullish();
const numberOrText = z.union([
  z.string().trim().min(1),
  z.number().int().transform(String),
]);
const code = z.string().trim().toLowerCase().nullish();
const person = z.object({ name: text, fullName: text }).nullish();
const item = z
  .object({
    name: text,
    productName: text,
    title: text,
    quantity: z.number().nonnegative().nullish(),
  })
  .transform((i) => ({
    title: i.productName || i.name || i.title,
    quantity: i.quantity,
  }));
const orderSchema = z
  .object({
    id: numberOrText.optional(),
    orderId: numberOrText.optional(),
    orderNumber: numberOrText.nullish(),
    status: code,
    orderStatus: code,
    statusLabel: text,
    customerName: text,
    userName: text,
    customer: person,
    user: person,
    storeName: text,
    store: person,
    storeImageUrl: text,
    createdAt: text,
    deliveryStatus: code,
    paymentStatus: code,
    courierName: text,
    items: z.array(item).nullish(),
  })
  .transform((row) => {
    const id = row.id ?? row.orderId ?? row.orderNumber;
    if (!id || (row.id && row.orderId && row.id !== row.orderId))
      throw new StaffError("invalid");
    return {
      id,
      number: row.orderNumber,
      createdAt: row.createdAt,
      status: row.orderStatus || row.status || "",
      statusLabel: row.statusLabel,
      customer:
        row.customerName ||
        row.userName ||
        row.customer?.fullName ||
        row.customer?.name ||
        row.user?.fullName ||
        row.user?.name,
      store: row.storeName || row.store?.name,
      storeImage: row.storeImageUrl,
      delivery: row.deliveryStatus,
      payment: row.paymentStatus,
      courier: row.courierName,
      items: row.items,
    };
  });
const userSchema = z
  .object({
    id: numberOrText.optional(),
    userId: numberOrText.optional(),
    fullName: text,
    name: text,
    username: text,
    email: text,
    role: code,
    userType: code,
  })
  .transform((row) => {
    const id = row.id ?? row.userId;
    if (
      !id ||
      (row.id && row.userId && row.id !== row.userId) ||
      (row.role && row.userType && row.role !== row.userType)
    )
      throw new StaffError("invalid");
    return {
      id,
      name: row.fullName || row.name || row.username,
      email: row.email,
      role: row.role || row.userType || "",
    };
  });
export type Order = z.output<typeof orderSchema>;
export type User = z.output<typeof userSchema>;
export const roles = ["all", "customer", "courier", "vendor"] as const;
export type RoleFilter = (typeof roles)[number];
export const pageSize = 10;
export type Page<T> = { rows: T[]; more: boolean };
const count = z.number().int().nonnegative().nullish();
const metadata = z.object({
  page: count,
  pageSize: count,
  totalCount: count,
  totalPages: count,
  hasNextPage: z.boolean().nullish(),
});

// The support operations have no response schema. Treat an unknown envelope
// as an error so that a contract change cannot masquerade as an empty list.
function readPage<T extends { id: string }>(
  raw: unknown,
  key: "orders" | "users",
  schema: z.ZodType<T>,
  page: number,
): Page<T> {
  const envelope = z.record(z.string(), z.unknown());
  const parsed = Array.isArray(raw)
    ? { [key]: raw }
    : envelope.safeParse(raw).data;
  if (!parsed || parsed.error === true || parsed.success === false)
    throw new StaffError("invalid");
  const meta = metadata.safeParse(parsed);
  const records = z
    .array(schema)
    .safeParse(parsed[key] ?? parsed.items ?? parsed.data);
  if (!meta.success || !records.success) throw new StaffError("invalid");
  const {
    totalPages,
    totalCount,
    hasNextPage,
    page: reported,
    pageSize: size,
  } = meta.data;
  const rows = records.data;
  if (
    (reported != null && reported !== page) ||
    size === 0 ||
    new Set(rows.map((r) => r.id)).size !== rows.length
  )
    throw new StaffError("invalid");
  const limit = size ?? pageSize;
  return {
    rows,
    more:
      rows.length > 0 &&
      (hasNextPage ??
        (totalPages != null
          ? page < totalPages
          : totalCount != null
            ? page * limit < totalCount
            : rows.length >= limit)),
  };
}
type Read = (path: string, options: Operation) => Promise<unknown>;
function pagination(page: number) {
  if (!Number.isSafeInteger(page) || page < 1 || page > 2147483647)
    throw new StaffError("invalid");
  return { page, pageSize };
}
export function supportApi(read: Read) {
  return {
    async orders(page: number, signal: AbortSignal) {
      return readPage(
        await read("support/orders", { signal, query: pagination(page) }),
        "orders",
        orderSchema,
        page,
      );
    },
    async users(page: number, role: RoleFilter, signal: AbortSignal) {
      if (!roles.includes(role)) throw new StaffError("invalid");
      const query = {
        ...pagination(page),
        ...(role === "all" ? {} : { role }),
      };
      const data = readPage(
        await read("support/users", { signal, query }),
        "users",
        userSchema,
        page,
      );
      if (role !== "all" && data.rows.some((u) => u.role !== role))
        throw new StaffError("invalid");
      return data;
    },
  };
}
export function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) % 16))
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .trim();
}
export function matches(order: Order, search: string, status: string) {
  const query = normalize(search);
  return (
    (!status || order.status === status) &&
    (!query ||
      [order.number, order.id, order.customer, order.store].some(
        (value) => value && normalize(value).includes(query),
      ))
  );
}
export function interval(error: unknown, normal: number) {
  if (error instanceof StaffError) {
    if (["denied", "invalid", "expired", "rejected"].includes(error.code))
      return false;
    if (error.code === "limited") return 120_000;
  }
  return error ? Math.max(normal, 60_000) : normal;
}
