// Grows a very hard level: one of Master is changed a little again and again, for as long as it gets harder, until it has
// several knots. For Endless' seeds (build-seeds.mjs) and the campaign's Masters (build-levels.mjs); most tries fail.
import { change, draftOf, generate, idle, toLevel } from '../../web/src/escape/core/generator.js';
import { makeRng } from '../../web/src/escape/core/random.js';
import { BAND, inBand, STATES, weigh } from '../../web/src/escape/core/seeded.js';

const SEARCH_MS = 6000, GROW_MS = 40000, STALL_MS = 12000;

/** A level with exactly these extras that is in the band and at least as hard as `aim` (`tough`, classify.js knots), or null: { level, par, rating }. */
export function grow(features, seed, aim) {
  const g = generate({ tier: 5, features, seed, timeMs: SEARCH_MS, maxStates: 30000 });
  if (!g || !features.every((f) => g.rating.features.includes(f))) return null;
  const rng = makeRng(seed ^ 0x9e3779b9), t0 = Date.now();
  let D = draftOf(g.level), cur = weigh(g.level, 45000);
  let best = cur?.tough ?? 0, since = t0;
  while (cur && Date.now() - t0 < GROW_MS && Date.now() - since < STALL_MS) {
    if (cur.tough > best) { best = cur.tough; since = Date.now(); }
    if (cur.tough >= aim && cur.r.states < STATES && inBand(cur) && !idle(cur.level, cur.r, features, 60000).length) return { level: cur.level, par: cur.r.par, rating: cur.rating };
    const next = change(D, rng), x = next && weigh(toLevel(next), 45000);
    if (!x || x.tough > BAND.to || !features.every((f) => x.rating.features.includes(f))) continue;
    if (x.tough >= cur.tough || rng() < Math.exp((x.tough - cur.tough) / 0.6)) { cur = x; D = next; }
  }
  return null;
}
