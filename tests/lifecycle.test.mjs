import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { allowed } from "../src/auth/access.ts";
import { StaffError } from "../src/api/http.ts";
import {
  needsLocation,
  singleFix,
  trackingDelay,
} from "../src/courier/tracking.ts";

test("courier permissions are method-specific and exclude unconfirmed features", () => {
  const id = randomUUID();
  for (const path of [
    "courier/dashboard",
    "courier/profile",
    "courier/my-legs",
    "courier/nearby",
    "courier/orders",
    "courier/income",
    "user/notifications",
  ]) {
    assert.ok(allowed("courier", path, {}));
    assert.ok(!allowed("courier", path, { body: {} }));
    assert.ok(!allowed("support", path, {}));
  }
  for (const path of [
    "courier/profile",
    "courier/vehicle",
    "courier/presence",
    "courier/location",
    "courier/legs/" + id,
  ]) {
    assert.ok(allowed("courier", path, { method: "PUT", body: {} }));
    assert.ok(!allowed("courier", path, { method: "DELETE" }));
  }
  for (const decision of ["accept", "reject"])
    assert.ok(
      allowed("courier", "courier/offers/" + id + "/" + decision, {
        method: "POST",
      }),
    );
  for (const path of [
    "admin/tickets",
    "courier/withdraw",
    "courier/documents",
    "courier/orders/1",
    "user/notifications/push",
    "support/users",
    "courier/offers/test/accept",
  ]) {
    for (const method of ["GET", "POST", "PUT", "DELETE"])
      assert.ok(!allowed("courier", path, { method }));
  }
});
test("location requires online duty or an incomplete delivery", () => {
  for (const online of [undefined, false])
    assert.equal(needsLocation(online, true, { status: "delivering" }), false);
  assert.equal(needsLocation(true, false, null), false);
  assert.equal(needsLocation(true, false, { status: "delivered" }), false);
  assert.equal(needsLocation(true, false, { status: "delivering" }), true);
  assert.equal(needsLocation(true, true, null), true);
  assert.equal(trackingDelay(new StaffError("denied")), false);
  assert.equal(trackingDelay(new StaffError("limited")), 120_000);
});
test("a watch that starts after cancellation is still removed", async () => {
  const signal = new AbortController();
  const deferred = Promise.withResolvers();
  let removed = 0;
  const read = singleFix(() => deferred.promise, signal.signal);
  signal.abort();
  await assert.rejects(read);
  deferred.resolve({
    remove() {
      removed++;
    },
  });
  await deferred.promise;
  assert.equal(removed, 1);
});
test("a synchronous callback removes the eventual watch exactly once", async () => {
  const controller = new AbortController();
  let removed = 0;
  const result = await singleFix(async (receive) => {
    receive("first");
    receive("second");
    return {
      remove() {
        removed++;
      },
    };
  }, controller.signal);
  controller.abort();
  assert.equal(result, "first");
  assert.equal(removed, 1);
});
test("stalled GPS reads time out and unsubscribe without a late result", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let removed = 0,
    emit;
  const read = singleFix(async (receive) => {
    emit = receive;
    return {
      remove() {
        removed++;
      },
    };
  }, new AbortController().signal);
  await Promise.resolve();
  t.mock.timers.tick(30_000);
  await assert.rejects(read);
  emit("late");
  assert.equal(removed, 1);
});
