import assert from "node:assert/strict";
import test from "node:test";

import { createBottomBarFeedback } from "../src/components/navigation/bottom-bar-feedback.ts";
test("a confirmed destination clears the pending selection without a rollback", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const rollback = t.mock.fn();
  const feedback = createBottomBarFeedback(rollback);
  const selection = { id: 1, item: "orders" };
  feedback.dispatch(selection, () => true);
  assert.equal(feedback.confirm("orders", selection), true);
  t.mock.timers.tick(1000);
  assert.equal(rollback.mock.callCount(), 0);
});

test("an earlier tab confirmation cannot replace a newer visual selection", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const rollback = t.mock.fn();
  const feedback = createBottomBarFeedback(rollback);
  const first = { id: 1, item: "orders" };
  const second = { id: 2, item: "offers" };
  feedback.dispatch(first, () => true);
  assert.equal(feedback.confirm(first.item, second), false);
  feedback.dispatch(second, () => true);
  assert.equal(feedback.confirm(second.item, second), true);
  t.mock.timers.tick(1000);
  assert.equal(rollback.mock.callCount(), 0);
});

test("an external route change supersedes the pending tab and cancels its timeout", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const rollback = t.mock.fn();
  const feedback = createBottomBarFeedback(rollback);
  const selection = { id: 1, item: "offers" };
  feedback.dispatch(selection, () => true);
  assert.equal(feedback.confirm("home", selection), true);
  t.mock.timers.tick(1000);
  assert.equal(rollback.mock.callCount(), 0);
});

test("an unhandled replacement rolls back only the newest dispatched request", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const rollback = t.mock.fn();
  const feedback = createBottomBarFeedback(rollback);
  feedback.dispatch({ id: 1, item: "home" }, () => true);
  t.mock.timers.tick(500);
  feedback.dispatch({ id: 2, item: "account" }, () => true);
  t.mock.timers.tick(500);
  assert.equal(rollback.mock.callCount(), 0);
  t.mock.timers.tick(500);
  assert.deepEqual(rollback.mock.calls.map(({ arguments: args }) => args), [[2]]);
});

test("prevented navigation, errors, and blur clear the pending request safely", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const rollback = t.mock.fn();
  const feedback = createBottomBarFeedback(rollback);
  feedback.dispatch({ id: 1, item: "home" }, () => false);
  assert.throws(() => feedback.dispatch({ id: 2, item: "offers" }, () => {
    throw new Error("replacement failed");
  }), /replacement failed/);
  feedback.dispatch({ id: 3, item: "account" }, () => true);
  feedback.reset();
  t.mock.timers.tick(1000);
  assert.deepEqual(rollback.mock.calls.map(({ arguments: args }) => args), [[1], [2]]);
});
