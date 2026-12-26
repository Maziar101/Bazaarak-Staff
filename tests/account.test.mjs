import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  accountApi,
  changes,
  readProfile,
  inboxCommand,
  inboxSchema,
  incomeSchema,
} from "../src/courier/account/contracts.ts";

test("income preserves unknowns, absent history and an explicitly empty list", () => {
  const empty = incomeSchema.parse({ transactions: [] });
  assert.equal(empty.total, undefined);
  assert.equal(empty.balance, undefined);
  assert.equal(empty.currency, undefined);
  assert.deepEqual(empty.transactions, []);
  assert.equal(incomeSchema.parse({ daily: [] }).transactions, undefined);
  for (const raw of [
    null,
    {},
    { total: "not a number" },
    { wallet: { balance: Infinity } },
    { transactions: [{}] },
  ])
    assert.equal(incomeSchema.safeParse(raw).success, false);
});

test("period and page requests pass the caller's signal", async () => {
  const signal = new AbortController().signal;
  const calls = [];
  const api = accountApi(async (...args) => {
    calls.push(args);
    throw new Error("blocked");
  });
  for (const period of ["7d", "30d"]) {
    await assert.rejects(api.income(period, signal), /blocked/);
    assert.deepEqual(calls.pop(), [
      "courier/income",
      { signal, query: { period } },
    ]);
  }
  await assert.rejects(api.inbox(2, signal), /blocked/);
  assert.deepEqual(calls.pop(), [
    "user/notifications",
    { signal, query: { page: 2, pageSize: 20 } },
  ]);
});
test("personal fields never grant delivery scope or imply verification", () => {
  const read = readProfile({ profile: { fullName: "test" } });
  assert.equal(read.access, undefined);
  assert.equal(read.info.rating, undefined);
  assert.equal(read.info.delivered, undefined);
  assert.equal(read.info.identity, undefined);
  const store_id = randomUUID();
  const store = readProfile({
    profile: {
      courier_kind: "store",
      store_id,
      documentsVerified: false,
      vehicleVerified: false,
    },
  });
  assert.equal(store.access.storeId, store_id);
  assert.equal(store.info.identity, false);
  assert.equal(store.info.vehicleCheck, false);
  assert.equal(
    readProfile({ courierKind: "platform" }).access.kind,
    "platform",
  );
  assert.throws(() => readProfile({}), /invalid/);
});
test("profile and vehicle writes whitelist only edited fields", async () => {
  const calls = [];
  const api = accountApi(async (...args) => {
    calls.push(args);
    throw new Error("blocked");
  });
  const draft = {
    city: " Test ",
    fullName: "test",
    vehicleColor: "آزمون",
    role: "admin",
    vehicleVerified: true,
    storeId: randomUUID(),
  };
  await assert.rejects(
    api.save("profile", { fullName: "test" }, draft),
    /blocked/,
  );
  await assert.rejects(api.save("vehicle", {}, draft), /blocked/);
  assert.deepEqual(calls, [
    ["courier/profile", { method: "PUT", body: { city: "Test" } }],
    ["courier/vehicle", { method: "PUT", body: { vehicleColor: "آزمون" } }],
  ]);
  assert.deepEqual(changes("profile", { city: "Test" }, { city: "" }), {
    city: null,
  });
  assert.deepEqual(
    changes(
      "profile",
      { dateOfBirth: "2001-02-01T10:00:00Z" },
      { dateOfBirth: "2001-02-01" },
    ),
    {},
  );
  assert.deepEqual(changes("profile", {}, { dateOfBirth: "۲۰۰۱-۰۲-۰۱" }), {
    dateOfBirth: "2001-02-01T00:00:00.000Z",
  });
});
test("invalid dates, insecure image URLs and no-op edits stop before transport", async () => {
  const calls = [];
  const api = accountApi(async (...args) => {
    calls.push(args);
  });
  for (const draft of [
    {},
    { dateOfBirth: "2025-02-29" },
    { avatarUrl: "http://example.org" },
    { avatarUrl: "https://person@example.org" },
    { avatarUrl: "javascript:alert(1)" },
  ]) {
    await assert.rejects(api.save("profile", {}, draft), /invalid/);
  }
  assert.equal(calls.length, 0);
});
test("notification actions require exact identifiers and no bodies", () => {
  const id = randomUUID();
  assert.deepEqual(inboxCommand({ kind: "read", id }), [
    "user/notifications/" + id + "/read",
    { method: "PUT" },
  ]);
  assert.deepEqual(inboxCommand({ kind: "read-all" }), [
    "user/notifications/read-all",
    { method: "PUT" },
  ]);
  assert.deepEqual(inboxCommand({ kind: "delete", id }), [
    "user/notifications/" + id,
    { method: "DELETE" },
  ]);
  for (const invalid of [
    { kind: "delete", id: "../read-all" },
    { kind: "unknown", id },
    { kind: "read", id: "" },
  ])
    assert.throws(() => inboxCommand(invalid), /invalid/);
  assert.equal(
    inboxSchema.safeParse({
      notifications: [
        { id, title: "Test" },
        { id, title: "Test" },
      ],
    }).success,
    false,
  );
  assert.equal(inboxSchema.parse({ notifications: [] }).unreadCount, undefined);
});

test("a nested identity without delivery scope never confers access", () => {
  const profile = {
    id: randomUUID(),
    courierCode: "TEST",
    isOnline: true,
    isOnDuty: false,
  };
  const read = readProfile({ profile });
  assert.equal(read.readOnlyId, profile.id);
  assert.equal(read.access, undefined);
  for (const bad of [
    { id: "invalid" },
    { id: "00000000-0000-0000-0000-000000000000" },
    { isOnline: 1 },
    { isOnDuty: null },
    { courierKind: "store" },
    { courier_kind: "unknown" },
    { storeId: randomUUID() },
  ]) {
    const invalid = readProfile({ profile: { ...profile, ...bad } });
    assert.equal(invalid.readOnlyId, undefined);
    assert.equal(invalid.access, undefined);
  }
  const conflict = readProfile({
    courierKind: "platform",
    profile: { ...profile, courier_kind: "store" },
  });
  assert.equal(conflict.readOnlyId, undefined);
  assert.equal(conflict.access, undefined);
});
