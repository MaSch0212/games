// What a finished level is made of, for the campaign, Endless, the server and the Workshop alike.
import { compile } from './board.js';
import { LABELS, rate } from './classify.js';
import { drawFeatures, FEATURES } from './features.js';
import { generate, idle, without } from './generator.js';
import { makeRng } from './random.js';
import { solve } from './solver.js';

/** What the player's board depends on, as one text (the server hashes the same parts: catalog.EscapeHashParts). @param {import('./types').Layout} l */
export const layoutOf = (l) => [...l.rows, ...l.blocks, ...l.kinds, ...l.exits].join('/');

/** The id of a campaign level: a hash of its layout, so the same board has the same id. */
export function levelId(l) {
  let a = 2166136261, b = 5381;
  for (const ch of layoutOf(l)) { a = Math.imul(a ^ ch.charCodeAt(0), 16777619); b = (Math.imul(b, 33) ^ ch.charCodeAt(0)) | 0; }
  return 'e' + (a >>> 0).toString(36) + (b >>> 0).toString(36).slice(-3);
}

/** A generated level (generator.js) as it is kept: its layout, par, tier and extras. */
export const shape = (g) => ({ ...g.level, par: g.par, tier: g.rating.tier, features: g.rating.features });

/** The level without extras that do nothing (of those asked for, `must`: 'all' or 'one' stays), when it stays of its tier: { level, rating, par, exact } as generate. */
function tidy(g, tier, features, must) {
  let best = g;
  const useless = idle(g.level, { par: g.par }, features, 150000);
  const kept = must === 'all' ? useless : must === 'one' && useless.length === features.length ? useless.slice(0, 1) : [];
  for (const f of useless) {
    if (kept.includes(f)) continue;
    const level = without(best.level, f), B = level && compile(level);
    if (!B || B.errors) continue;
    const r = solve(B, undefined, { maxStates: 150000 });
    if (r.status !== 'solved') continue;
    const rating = rate(B, r);
    if (rating.tier === tier) best = { ...best, level, rating, solution: r.moves, par: r.par };
  }
  return { ...best, exact: best.rating.tier === tier && !kept.length };
}

/**
 * A level of `tier`, its extras drawn (`allow`: from these; `pick`: these alone, one at least) or given (`features`).
 * Seeds are tried until one is of the tier and every extra of it does something, or the time is up; then the best one.
 * @param {{ tier: number, features?: string[] | null, allow?: string[] | null, pick?: string[] | null, seed?: number, timeMs?: number, aim?: number, plan?: import('./types').Plan, maxStates?: number, mask?: any, w?: number, h?: number }} opts
 * @returns {import('./types').Made | null}
 */
export function makeLevel({ tier, features = null, allow = null, pick = null, seed = 1, timeMs = 10000, ...rest }) {
  const t0 = Date.now();
  let best = null;
  for (let k = 0; k < 40; k++) {
    const left = timeMs - (Date.now() - t0);
    if (k && left < 300) break;
    const s = (seed + k * 104729) >>> 0, rng = makeRng(s ^ 0x5bd1e995);
    let f = features;
    if (!f && pick) { f = pick.filter(() => rng() < 0.6); if (!f.length && pick.length) f = [pick[Math.floor(rng() * pick.length)]]; f = f.slice(0, 4); }
    f ??= drawFeatures(rng, tier, allow ?? FEATURES);
    let g = generate({ tier, features: f, seed: s, timeMs: Math.min(left, Math.max(1500, timeMs * 0.45)), spare: !features, ...rest });
    if (!g) continue;
    if (!g.exact) g = tidy(g, tier, f, features ? 'all' : pick ? 'one' : '');
    if (!best || (g.exact && !best.exact) || (g.exact === best.exact && g.off < best.off)) best = g;
    if (best.exact) break;
  }
  return best && { ...shape(best), exact: best.exact };
}
export { LABELS };
