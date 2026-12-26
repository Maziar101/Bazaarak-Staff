import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { command, courierApi } from "../src/courier/api.ts";
import {
  nextStage,
  stages,
  eligible,
  scopedMission,
  point,
  parse,
  profileSchema,
  assignedSchema,
  assignedMission,
  filters,
} from "../src/courier/model.ts";
import { layoutTiles, validTemplate } from "../src/courier/tiles.ts";

test("only adjacent forward transitions can reach the transport", () => {
  const path = ["pending_pickup", "picked_up", "delivering", "delivered"];
  assert.deepEqual(stages, path);
  const id = randomUUID();
  for (const [index, status] of path.entries()) {
    const leg = { id, status };
    assert.equal(nextStage(status), path[index + 1]);
    for (const next of path) {
      const build = () => command({ kind: "advance", leg, next });
      if (next === path[index + 1])
        assert.deepEqual(build(), [
          "courier/legs/" + id,
          { method: "PUT", body: { status: next } },
        ]);
      else assert.throws(build, /rejected/);
    }
  }
  assert.equal(nextStage("pending_pickup", "delivering"), undefined);
  assert.equal(nextStage("cancelled"), undefined);
  assert.equal(nextStage("unknown"), undefined);
});

test("offer decisions use a leg identifier, no body and one POST", () => {
  const id = randomUUID();
  for (const kind of ["accept", "reject"]) {
    assert.deepEqual(command({ kind, leg: { id } }), [
      "courier/offers/" + id + "/" + kind,
      { method: "POST" },
    ]);
  }
});

test("availability explicitly sets duty and online together", () => {
  for (const online of [true, false]) {
    assert.deepEqual(command({ kind: "presence", online }), [
      "courier/presence",
      { method: "PUT", body: { online, onDuty: online } },
    ]);
  }
});

test("store visibility requires a matching assignment, even for an active leg", () => {
  const storeId = randomUUID();
  const courier = { kind: "store", storeId };
  const leg = { storeId };
  assert.ok(eligible(courier, leg));
  assert.equal(scopedMission(courier, leg), leg);
  for (const other of [{}, { storeId: randomUUID() }]) {
    assert.equal(eligible(courier, other), false);
    assert.throws(() => scopedMission(courier, other), /denied/);
  }
  assert.ok(eligible({ kind: "platform" }, leg));
  assert.equal(eligible({ kind: "unknown" }, leg), false);
  for (const blocked of [
    { courierId: randomUUID() },
    { needsVendorConfirm: true },
    { status: "delivered" },
    { status: "cancelled" },
  ]) {
    assert.equal(eligible({ kind: "platform" }, blocked), false);
  }
});

test("unknown courier scopes and missing leg identifiers fail closed", () => {
  for (const input of [
    null,
    undefined,
    {},
    { courierKind: "store" },
    { courier_kind: "store", courierKind: "platform" },
  ]) {
    assert.throws(() => parse(profileSchema, input), /invalid/);
  }
  for (const invalid of [
    {},
    { orderId: randomUUID() },
    { id: "../other" },
    { legId: "" },
  ]) {
    assert.throws(() => parse(assignedSchema, { legs: [invalid] }), /invalid/);
  }
});

test("no GPS fallback for absent, malformed or out-of-range readings", async () => {
  let sends = 0;
  const api = courierApi(async () => {
    sends++;
  });
  for (const value of [
    undefined,
    null,
    Infinity,
    -Infinity,
    NaN,
    "",
    false,
    181,
    -181,
  ]) {
    assert.equal(point(value, value), undefined);
    await assert.rejects(
      api.location(
        { latitude: value, longitude: value },
        new AbortController().signal,
      ),
      /invalid/,
    );
  }
  assert.equal(sends, 0);
  assert.equal(layoutTiles([], 390, 210), undefined);
});
test("map templates require all XYZ fields and credential-free HTTPS", () => {
  for (const bad of [
    "http://test.invalid/{z}/{x}/{y}",
    "https://user@test.invalid/{z}/{x}/{y}",
    "/no-tiles",
    "/{x}/{y}",
    "file:///{z}/{x}/{y}",
  ])
    assert.equal(validTemplate(bad), false);
  assert.ok(validTemplate("/tiles/{z}/{x}/{y}"));
});

test("requests forward cancellation, apply documented filters and never retry writes", async () => {
  const { signal } = new AbortController();
  const calls = [];
  const api = courierApi(async (path, options) => {
    calls.push([path, options]);
    throw new Error("transport stopped");
  });
  for (const filter of filters) {
    await assert.rejects(api.history(filter, signal), /transport stopped/);
    assert.deepEqual(calls.pop(), [
      "courier/orders",
      { signal, query: { filter } },
    ]);
  }
  for (const read of [api.dashboard, api.profile, api.nearby]) {
    await assert.rejects(read(signal), /transport stopped/);
    assert.equal(calls.pop()[1].signal, signal);
  }
  await assert.rejects(
    api.perform({ kind: "accept", leg: { id: randomUUID() } }),
    /transport stopped/,
  );
  assert.equal(calls.length, 1);
});

test("an identity-only assignment requires matching leg and store IDs", () => {
  const leg = { id: randomUUID(), storeId: randomUUID() };
  assert.equal(assignedMission(leg, { ...leg }), leg);
  for (const other of [
    null,
    { ...leg, id: randomUUID() },
    { ...leg, storeId: randomUUID() },
    { id: leg.id },
  ])
    assert.throws(() => assignedMission(leg, other), /denied/);
  assert.throws(() => assignedMission({ id: leg.id }, { id: leg.id }), /denied/);
});

test("malformed nearby envelopes cannot be read as no offers", async () => {
  const signal = new AbortController().signal;
  for (const raw of [null, {}, { offers: null }, { offers: [{}] }])
    await assert.rejects(courierApi(async () => raw).nearby(signal), /invalid/);
});
