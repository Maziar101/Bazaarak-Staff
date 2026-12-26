import { z } from "zod";
import { StaffError } from "../api/http.ts";

export const filters = ["all", "active", "completed", "cancelled"] as const;
export type Filter = (typeof filters)[number];
export const stages = [
  "pending_pickup",
  "picked_up",
  "delivering",
  "delivered",
] as const;
export type Stage = (typeof stages)[number];

export function nextStage(
  status: string,
  hint?: string | null,
): Stage | undefined {
  const index = stages.findIndex((v) => v === status);
  if (index < 0) return;
  const next = stages[index + 1];
  if (hint && hint !== next) return;
  return next;
}

const text = z.string().trim().nullish();
const count = z.number().int().nonnegative().nullish();
const uuid = z
  .string()
  .guid()
  .refine((value) => value !== "00000000-0000-0000-0000-000000000000")
  .transform((v) => v.toLowerCase());
const storeFields = z.object({
  storeId: uuid.nullish(),
  store_id: uuid.nullish(),
  storeName: text,
});
const coordinates = {
  latitude: z.number().min(-90).max(90).nullish(),
  longitude: z.number().min(-180).max(180).nullish(),
};
export type Point = { latitude: number; longitude: number };
export function point(
  latitude: unknown,
  longitude: unknown,
): Point | undefined {
  if (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  )
    return { latitude, longitude };
}

const profileFields = storeFields.extend({
  courierKind: text,
  courier_kind: text,
  store: z.object({ id: uuid.nullish(), name: text }).nullish(),
});
const scopedProfile = profileFields
  .extend({ profile: profileFields.nullish() })
  .transform((raw) => {
    const p = raw.profile ?? raw;
    const kinds = [
      raw.courierKind,
      raw.courier_kind,
      p.courierKind,
      p.courier_kind,
    ]
      .filter(Boolean)
      .map((k) => k!.toLowerCase());
    const ids = [
      p.storeId,
      p.store_id,
      raw.storeId,
      raw.store_id,
      p.store?.id,
      raw.store?.id,
    ].filter(Boolean);
    if (
      new Set(kinds).size !== 1 ||
      new Set(ids).size > 1 ||
      !["platform", "store"].includes(kinds[0]) ||
      (kinds[0] === "store" && !ids[0])
    )
      throw new StaffError("invalid");
    return {
      kind: kinds[0] as "platform" | "store",
      storeId: ids[0],
      storeName:
        p.storeName || raw.storeName || p.store?.name || raw.store?.name,
    };
  });
export type Profile = z.output<typeof scopedProfile>;

// The authenticated profile also has a nested, identity-only contract.
// Never reinterpret an explicit, incomplete or conflicting scope as this one.
const noScope = {
  courierKind: z.never().optional(),
  courier_kind: z.never().optional(),
  storeId: z.never().optional(),
  store_id: z.never().optional(),
  store: z.never().optional(),
  storeName: z.never().optional(),
};
const identityProfile = z
  .object({
    ...noScope,
    profile: z.object({
      ...noScope,
      id: uuid,
      courierCode: z.string().trim().min(1),
      isOnline: z.boolean(),
      isOnDuty: z.boolean(),
    }),
  })
  .transform(({ profile }) => ({
    kind: "readOnly" as const,
    profileId: profile.id,
  }));
export const profileSchema = z.union([identityProfile, scopedProfile]);

const entry = storeFields
  .extend({
    ...coordinates,
    id: uuid.nullish(),
    legId: uuid.nullish(),
    storeLat: coordinates.latitude,
    storeLng: coordinates.longitude,
    orderNumber: z.union([z.string(), z.number()]).nullish(),
    customerName: text,
    distanceKm: z.number().nonnegative().nullish(),
    status: text,
    courierStatus: text,
    nextStatus: text,
    statusLabel: text,
    courierId: text,
    needsVendorConfirm: z.boolean().nullish(),
  })
  .transform((row) => {
    const id = row.legId ?? row.id;
    if (!id || (row.storeId && row.store_id && row.storeId !== row.store_id))
      throw new StaffError("invalid");
    return {
      ...row,
      id,
      storeId: row.storeId ?? row.store_id,
      status: row.courierStatus || row.status || "",
      pickup: point(row.storeLat, row.storeLng),
      offerPoint: point(row.latitude, row.longitude),
    };
  });
export type Leg = z.output<typeof entry>;
export const dashboardSchema = z.object({
  profile: z.object({ id: uuid.optional() }).nullish(),
  presence: z.object({ online: z.boolean(), onDuty: z.boolean().nullish() }),
  today: z
    .object({ totalOrders: count, success: count, inProgress: count })
    .nullish(),
  currentMission: entry.nullish(),
});
export const nearbySchema = z.object({ offers: z.array(entry) });
export const historySchema = z.object({
  orders: z.array(entry),
  stats: z.object({ active: count, total: count, completed: count }).nullish(),
});
export const assignedSchema = z.object({ legs: z.array(entry).max(1) });
export const messageSchema = z
  .object({ error: z.boolean().optional(), message: text })
  .nullable();

export function parse<T>(schema: z.ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw);
  if (!result.success) throw new StaffError("invalid");
  return result.data;
}

export function eligible(profile: Profile, leg: Leg) {
  if (
    leg.needsVendorConfirm ||
    leg.courierId ||
    (leg.status && leg.status !== "pending_pickup")
  )
    return false;
  return (
    profile.kind === "platform" ||
    (profile.kind === "store" &&
      !!profile.storeId &&
      leg.storeId === profile.storeId)
  );
}
export function scopedMission(profile: Profile, leg?: Leg | null) {
  if (
    leg &&
    profile.kind === "store" &&
    (!profile.storeId || leg.storeId !== profile.storeId)
  )
    throw new StaffError("denied");
  return leg ?? null;
}
// An authenticated assignment can confirm a read without granting store or
// platform permissions. Never infer the courier's scope from the order's store.
export function assignedMission(current: Leg, assigned?: Leg | null): Leg {
  if (
    !assigned ||
    current.id !== assigned.id ||
    !current.storeId ||
    current.storeId !== assigned.storeId
  )
    throw new StaffError("denied");
  return current;
}

export function progressAllowed(leg: Leg, desired: Stage) {
  if (nextStage(leg.status, leg.nextStatus) !== desired)
    throw new StaffError("rejected");
}
