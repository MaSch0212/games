// Grows a very hard level: one of Master is changed a little again and again, for as long as it gets harder, until it has
// several knots. For Endless' seeds (build-seeds.mjs) and the campaign's Masters (build-levels.mjs); most tries fail.
import { change, draftOf, generate, idle, toLevel, withExtra } from '../../web/src/escape/core/generator.js';
import { makeRng, pick, randInt } from '../../web/src/escape/core/random.js';
import { another, BAND, inBand, STATES, weigh } from '../../web/src/escape/core/seeded.js';

const SEARCH_MS = 6000, GROW_MS = 40000, STALL_MS = 12000, GRAFT_MS = 60000;
/** A level made from another has less than this of its board. */
const ALIKE = 0.6;
/** How often the missing extras are tried on each board. */
const PUTS = 8;

/** A level with exactly these extras that is in the band and at least as hard as `aim` (`tough`, classify.js knots), or null: { level, par, rating }. */
export function grow(features, seed, aim) {
  const g = generate({ tier: 5, features, seed, timeMs: SEARCH_MS, maxStates: 30000 });
  if (!g || !features.every((f) => g.rating.features.includes(f))) return null;
  return climb(draftOf(g.level), weigh(g.level, 45000), features, makeRng(seed ^ 0x9e3779b9), aim);
}

/**
 * The same from a level that has several knots already (`bases`, with some of these extras, never all), for extras `grow` hardly
 * ever gets there with. The board is changed first, staying as hard, until it is another one; then what it lacks is tried on it
 * and on every board after it. (With the extra on from the start hardly a change holds: it soon comes to nothing.)
 */
export function graft(bases, features, seed, aim) {
  const rng = makeRng(seed), fit = bases.filter((l) => l.features.length < features.length && l.features.every((f) => features.includes(f)));
  if (!fit.length) return null;
  const base = pick(rng, fit), lacks = features.filter((f) => !base.features.includes(f)), t0 = Date.now();
  let D = another(base, rng), same = 1;
  while (Date.now() - t0 < GRAFT_MS) {
    const next = change(D, rng), level = next && toLevel(next);
    if (!level) continue;
    const now = alike(level, base), away = same >= ALIKE;
    // what does not lead away from the first board is seldom worth solving
    if (away ? now >= same && rng() < 0.8 : now >= ALIKE) continue;
    const x = weigh(level, STATES, true);
    if (!x || !inBand(x) || !base.features.every((f) => x.rating.features.includes(f))) continue;
    D = next; same = now;
    for (let i = 0; same < ALIKE && i < PUTS; i++) {
      let P = D;
      for (const f of lacks) P = P && withExtra(P, f, rng, randInt(rng, 1, 3));
      const y = P && weigh(toLevel(P), STATES, true);
      if (y && y.tough >= aim && inBand(y) && works(y, features)) return { level: y.level, par: y.r.par, rating: y.rating };
    }
  }
  return null;
}

/** How much two boards have in common, however one is turned or mirrored: the share of the blocks' inner edges in the same places. */
export function alike(a, b) {
  const edges = (g) => new Set(g.flatMap((row, y) => row.flatMap((c, x) => (c === '.' ? [] : [...(row[x + 1] === c ? [`${x},${y},h`] : []), ...(g[y + 1]?.[x] === c ? [`${x},${y},v`] : [])]))));
  const A = edges(a.blocks.map((r) => [...r]));
  let g = b.blocks.map((r) => [...r]), most = 0;
  for (let i = 0; i < 8; i++) {
    if (i === 4) g = g.map((r) => [...r].reverse());
    if (g.length === a.blocks.length && g[0].length === a.blocks[0].length) { const B = edges(g), n = [...A].filter((e) => B.has(e)).length; most = Math.max(most, n / (A.size + B.size - n || 1)); }
    g = g[0].map((_, x) => g.map((r) => r[x]).reverse());
  }
  return most;
}

/** Whether a level has all these extras, and needs every one of them. */
const works = (x, features) => features.every((f) => x.rating.features.includes(f)) && !idle(x.level, x.r, features, 60000).length;

function climb(D, cur, features, rng, aim) {
  const t0 = Date.now();
  let best = cur?.tough ?? 0, since = t0;
  while (cur && Date.now() - t0 < GROW_MS && Date.now() - since < STALL_MS) {
    if (cur.tough > best) { best = cur.tough; since = Date.now(); }
    if (cur.tough >= aim && cur.r.states < STATES && inBand(cur) && works(cur, features)) return { level: cur.level, par: cur.r.par, rating: cur.rating };
    const next = change(D, rng), x = next && weigh(toLevel(next), 45000);
    if (!x || x.tough > BAND.to || !features.every((f) => x.rating.features.includes(f))) continue;
    if (x.tough >= cur.tough || rng() < Math.exp((x.tough - cur.tough) / 0.6)) { cur = x; D = next; }
  }
  return null;
}
