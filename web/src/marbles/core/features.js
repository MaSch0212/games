// The extras a level can have on top of plain boxes and trays, in the order the campaign teaches them.
export const FEATURES = ['hidden', 'feeder', 'veiled', 'tied', 'arrow', 'plate', 'tube', 'chain', 'coupled', 'chest', 'crate', 'lock', 'bolt', 'stack', 'gear', 'glass', 'geode', 'gate', 'chameleon', 'big', 'parcel', 'mixed', 'moon', 'roller', 'wool', 'icy', 'duo', 'cat'];
/** Those the shipped campaign has: the newer ones get their chapters when it is made anew. */
export const TAUGHT = FEATURES.slice(0, FEATURES.indexOf('gate'));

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

/** Which extras a compiled level uses. */
export function featuresOf(B) {
  const has = {
    hidden: B.boxes.some((b) => b.hidden), feeder: B.givers.some((g) => g.kind === 'feeder'), veiled: B.lanes.some((l) => l.some((t) => t.hidden)),
    tied: B.boxes.some((b) => b.tie >= 0), arrow: B.boxes.some((b) => b.arrow >= 0), tube: B.tube.some(Boolean), coupled: B.lanes.some((l) => l.some((t) => t.lane >= 0)),
    chest: B.chests, lock: B.lanes.some((l) => l.some((t) => t.lock)), gear: B.givers.some((g) => g.kind === 'gear'), geode: B.geodes,
    chameleon: B.swaps.length > 0, big: B.boxes.some((b) => b.half >= 0),
    mixed: B.boxes.some((b) => b.mix), moon: B.moons > 0, wool: B.lanes.some((l) => l.some((t) => t.wool)), icy: B.icy, duo: B.lanes.some((l) => l.some((t) => t.two)),
  };
  for (const [kind, f] of [['p', 'plate'], ['l', 'chain'], ['c', 'crate'], ['b', 'bolt'], ['s', 'stack'], ['g', 'glass'], ['d', 'gate'], ['k', 'parcel'], ['r', 'roller'], ['n', 'cat']]) has[f] = B.covers.some((k) => k.kind === kind);
  return FEATURES.filter((f) => has[f]);
}
