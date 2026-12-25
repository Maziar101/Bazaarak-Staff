import { interval } from "../src/api/polling.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { matches, normalize, supportApi } from "../src/support/model.ts";
import { StaffError } from "../src/api/http.ts";
const signal = new AbortController().signal;

test("support orders request only documented parameters and retain safe detail fields", async () => {
  const api = supportApi(async (path, options) => {
    assert.equal(path, "support/orders");
    assert.deepEqual(options, { signal, query: { page: 1, pageSize: 10 } });
    return {
      orders: [
        {
          id: "test",
          orderNumber: 1048,
          customerName: "سارا",
          storeName: "نارنج",
          status: "Preparing",
          items: [{ productName: "نمونه", quantity: 1, private: "secret" }],
          secret: "secret",
        },
      ],
      totalCount: 12,
    };
  });
  const page = await api.orders(1, signal);
  assert.equal(page.more, true);
  const [row] = page.rows;
  assert.equal(row.items[0].title, "نمونه");
  assert.ok(!JSON.stringify(page).includes("secret"));
  assert.ok(matches(row, "۱۰۴۸", "preparing"));
  assert.ok(matches(row, "١٠٤٨", ""));
  assert.ok(matches(row, " سارا ", ""));
  assert.ok(matches(row, "نارنج", ""));
  assert.ok(!matches(row, "", "delivered"));
  assert.equal(normalize("علي كريمي"), "علی کریمی");
});
test("support roles use the server query, skip all and never expose unrelated fields", async () => {
  const calls = [];
  const api = supportApi(async (path, opts) => {
    calls.push([path, opts.query]);
    return {
      items: [{ id: 2, fullName: "test", role: "Courier", token: "hidden" }],
      page: 2,
      totalPages: 2,
    };
  });
  const data = await api.users(2, "courier", signal);
  assert.equal(data.more, false);
  assert.equal(data.rows[0].role, "courier");
  assert.equal(data.rows[0].token, undefined);
  await api.users(2, "all", signal);
  assert.deepEqual(calls, [
    ["support/users", { page: 2, pageSize: 10, role: "courier" }],
    ["support/users", { page: 2, pageSize: 10 }],
  ]);
  await assert.rejects(api.users(2, "vendor", signal), /invalid/);
});
test("bad queries are rejected before transport", async () => {
  const api = supportApi(async () => assert.fail("Unexpected network access"));
  for (const page of [0, -1, Infinity, 1.1])
    await assert.rejects(api.orders(page, signal), /invalid/);
  await assert.rejects(api.users(1, "admin", signal), /invalid/);
});
test("missing envelopes, repeated identities and reported errors do not become empty states", async () => {
  for (const data of [
    {},
    null,
    { orders: null },
    { orders: [{}] },
    [{ id: "a" }, { id: "a" }],
    { orders: [], error: true },
    { orders: [], page: 2 },
    [{ id: "x", orderId: "y" }],
  ]) {
    await assert.rejects(
      supportApi(async () => data).orders(1, signal),
      /invalid/,
    );
  }
  assert.deepEqual(await supportApi(async () => []).orders(1, signal), {
    rows: [],
    more: false,
  });
});
test("polling backs off on transport failures and stops on denial or invalid responses", () => {
  assert.equal(interval(null, 30_000), 30_000);
  assert.equal(interval(new StaffError("network"), 30_000), 60_000);
  assert.equal(interval(new StaffError("limited"), 60_000), 120_000);
  for (const code of ["denied", "invalid", "expired", "rejected"])
    assert.equal(interval(new StaffError(code), 30_000), false);
});
