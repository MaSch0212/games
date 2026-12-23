// The difficulty range of an Endless mode's "New level" (1 Easy ... 5 Master; 6, Extreme, in Hive): each new level gets a
// tier drawn at random from it. The bar that sets it: shared/hub/Endless.tsx.
export type TierRange = [number, number];
export const FULL_RANGE: TierRange = [1, 5];

/** A range read from storage: two tiers from 1 to `top` (6: Hive's Extreme), the lower first; anything else is Easy to Master. */
export function rangeOf(v: unknown, top = 5): TierRange {
  if (!Array.isArray(v) || v.length !== 2) return [...FULL_RANGE];
  const [a, b] = v.map((x) => Math.round(Number(x)));
  return a >= 1 && b <= top && a <= b ? [a, b] : [...FULL_RANGE];
}

/** A tier drawn at random from the range, each as likely. */
export const tierIn = (r: TierRange, random = Math.random) => r[0] + Math.floor(random() * (r[1] - r[0] + 1));
