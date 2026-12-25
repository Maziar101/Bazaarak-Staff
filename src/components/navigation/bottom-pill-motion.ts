export const activeGrowth = 0.35;
export const iconSize = 17;
export const labelGap = 6;
export const pillInset = 1;
const horizontalPadding = 12;

// Allow long translations to use the gap beside a neighboring icon without
// moving the touch targets or reducing the clearance around that icon.
export function getContentLimit(index: number, count: number, slotWidth: number) {
  "worklet";
  const sides = index === 0 || index === count - 1 ? 1 : 2;
  const clearance = Math.max(0, (slotWidth - iconSize) / 2 - labelGap);
  return slotWidth * (1 + activeGrowth) - 2 * pillInset + sides * clearance;
}

export function getTabPill(index: number, count: number, slotWidth: number, labelWidth: number) {
  "worklet";
  const slot = slotWidth * (1 + activeGrowth) - 2 * pillInset;
  const content = iconSize + labelGap + labelWidth + 2 * horizontalPadding;
  const width = labelWidth ? Math.min(content, getContentLimit(index, count, slotWidth)) : slot;
  const inset = Math.max(0, (width - slot) / 2);
  return { width, shift: index === 0 ? inset : index === count - 1 ? -inset : 0 };
}

// One weight per tab. Their sum stays at one, even when a slide is interrupted.
export function getPillFrame(
  weights: readonly number[],
  labelWidths: readonly number[],
  slotWidth: number,
  rtl: boolean,
) {
  "worklet";
  let offset = 0;
  let width = 0;
  let stretch = 0;
  for (let i = 0; i < weights.length; i++) {
    const weight = weights[i];
    if (!weight) continue;
    const tab = getTabPill(i, weights.length, slotWidth, labelWidths[i]);
    offset += ((i - (weights.length - 1) / 2) * slotWidth + tab.shift) * weight;
    width += tab.width * weight;
    stretch += weight * (1 - weight);
  }

  // The leading edge moves ahead of the center, then the trailing edge catches up.
  const available = slotWidth * (weights.length + activeGrowth) - 2 * (Math.abs(offset) + pillInset);
  return {
    width: Math.min(width + stretch * slotWidth, available),
    translateX: rtl ? -offset : offset,
  };
}
