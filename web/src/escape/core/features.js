// The extras a level can have on top of plain blocks and exits, in the order the campaign teaches them.
export const FEATURES = ['stone', 'arrow', 'ice', 'layer', 'crate', 'lock', 'shutter', 'frost', 'mat', 'latch', 'change', 'paint', 'count', 'fuse'];

/** The most extras a level of a tier has when they are drawn (index: tier). */
export const MOST = [0, 1, 2, 3, 3, 4];

/** Extras drawn for a level of `tier` from `allow`: none now and then on the easier tiers, one at least from Hard on. */
export function drawFeatures(rng, tier, allow = FEATURES) {
  const pool = [...allow], out = [];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const low = tier >= 3 ? 1 : 0, high = MOST[Math.min(tier, 5)];
  const n = low + Math.floor(rng() * (high - low + 1));
  for (const f of pool) if (out.length < n) out.push(f);
  return FEATURES.filter((f) => out.includes(f));
}
