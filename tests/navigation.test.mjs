import assert from "node:assert/strict";
import test from "node:test";
import {
  destinations,
  workspaceSelection,
} from "../src/components/navigation/bottom-navigation-items.ts";

test("each role resolves its five tabs including the separate Account route", () => {
  for (const role of ["courier", "support"]) {
    assert.equal(destinations[role].length, 5);
    for (const { key } of destinations[role]) {
      const account = key === "account";
      assert.equal(
        workspaceSelection(
          role,
          account ? "/account" : "/" + role,
          account ? undefined : key,
        ),
        key,
      );
    }
    assert.equal(workspaceSelection(role, "/"), null);
    assert.equal(workspaceSelection(role, "/" + role, "account"), "home");
  }
  assert.equal(workspaceSelection("courier", "/courier", "active"), "orders");
  assert.equal(workspaceSelection("support", "/support", "active"), "home");
  assert.equal(workspaceSelection("support", "/support", "income"), "home");
  assert.equal(workspaceSelection("courier", "/courier", "tickets"), "home");
  assert.equal(workspaceSelection("support", "/courier"), null);
  assert.equal(workspaceSelection("courier", "/support"), null);
});

test("inbox and editors hide navigation without hiding ordinary Account or workspace tabs", () => {
  const selected = (path, view) =>
    workspaceSelection("courier", path, "income", view);
  assert.equal(selected("/courier", "inbox"), null);
  assert.equal(selected("/account", "inbox"), null);
  assert.equal(selected("/account", "profile"), null);
  assert.equal(selected("/account", "vehicle"), null);
  assert.equal(selected("/account", ""), "account");
  assert.equal(selected("/courier", ""), "income");
});
