import assert from "node:assert/strict";
import test from "node:test";

import { activeGrowth, getContentLimit, getPillFrame, iconSize, labelGap, pillInset } from "../src/components/navigation/bottom-pill-motion.ts";

const labels = [26, 57, 55, 22, 30];
const selected = (index) => labels.map((_, i) => Number(i === index));
const mix = (from, to, t) => from.map((value, i) => value * (1 - t) + to[i] * t);

test("the pill fits each label and stays centered on the existing expanded slot", () => {
  const slot = 80;
  for (let i = 0; i < labels.length; i++) {
    const frame = getPillFrame(selected(i), labels, slot, false);
    assert.equal(frame.translateX, (i - 2) * slot);
    assert.equal(frame.width, labels[i] + 47);
    assert.equal(getPillFrame(selected(i), labels, slot, true).translateX, -frame.translateX);
  }
  assert.equal(getPillFrame(selected(-1), labels, slot, false).width, 0);
});

test("adjacent and distant slides stretch, stay inside the row, and settle in either direction", () => {
  for (const row of [294, 334, 364, 584]) {
    const slot = row / (labels.length + activeGrowth);
    for (const [from, to] of [[0, 1], [1, 0], [0, 4], [4, 0], [2, 3]]) {
      const frame = (t) => getPillFrame(mix(selected(from), selected(to), t), labels, slot, false);
      assert.ok(frame(0.5).width > (frame(0).width + frame(1).width) / 2);
      for (let step = 0; step <= 20; step++) {
        const { width, translateX } = frame(step / 20);
        assert.ok(Math.abs(translateX) + width / 2 <= row / 2 - pillInset + 1e-6);
        if (step) assert.ok((translateX - frame((step - 1) / 20).translateX) * (to - from) > 0);
      }
    }
  }
});

test("rapid retargeting starts from the current frame and settles at the latest tab", () => {
  const current = mix(selected(0), selected(4), 0.35);
  const frame = (weights) => getPillFrame(weights, labels, 68, false);
  assert.deepEqual(frame(mix(current, selected(1), 0)), frame(current));
  assert.deepEqual(frame(mix(current, selected(1), 1)), frame(selected(1)));
  assert.ok(frame(mix(current, selected(1), 0.5)).width > 0);
});

test("long edge labels expand inward and leave clearance for the neighboring icon", () => {
  const slot = 334 / (labels.length + activeGrowth);
  const widths = [65, 57, 55, 22, 65];
  for (const index of [0, 4]) {
    const frame = getPillFrame(selected(index), widths, slot, false);
    assert.ok(frame.width >= iconSize + labelGap + widths[index] + 8);
    assert.ok(Math.abs(Math.abs(frame.translateX) + frame.width / 2 - (167 - pillInset)) < 1e-6);
    assert.ok(frame.width <= getContentLimit(index, labels.length, slot));
  }
});
