// Bubbles: the campaign as a sequence chosen from a pool of accepted candidates (docs/bubbles-generator.md): best
// quality first, with a penalty for looking like the last three levels, no twins anywhere, gaps between motifs, caps on shapes,
// and a showcase level every 5th of a chapter. Deterministic: ties go to the lower seed. Also validate(): casual games
// on a finished level, with seeds of their own (the star lines were set on other games).
import { loadLevel, SHOT_BONUS } from '../../web/src/bubbles/core/engine.js';
import { play } from '../../web/src/bubbles/core/judge.js';
import { distance } from './fingerprint.mjs';

export const ASSEMBLY = {
  dup: 0.12, // closer than this (fingerprint distance) to ANY level of the campaign: a twin, never taken
  near: 0.3, // closer than this to one of the last levels costs (linear), with these weights for the last 1, 2, 3
  window: [0.5, 0.3, 0.2],
  motifGap: 25, // a motif never within 25 levels of its last use (2130 levels: a cap on the total would run out)
  shapeCap: 2, // an asymmetric shape (lean, sweep, ...) at most twice per chapter (a wave is a chapter) and tier
  sameShape: 0.25, sameCeil: 0.15, // the cost of repeating the previous level's shape / ceiling style
  showcaseEvery: 5, showcaseQ: 0.75, // every 5th level of a chapter: the most spectacular of quality >= 0.75
  // when every candidate of a slot breaks the motif gap or the shape cap (a few motifs are on most candidates), the
  // best is taken anyway, at these costs: the motif used longest ago, the shape least repeated wins
  softMotif: 1, softShape: 0.5,
};
/** How spectacular a level is: its biggest shot and its drops. */
export const spectacle = (c) => Math.min(1, c.top1 / 0.45) * 0.6 + Math.min(1, c.drop / 0.6) * 0.4;

/**
 * slots: [{ chapter, wave?, tier, kind, fixed? }] (kind: what a candidate must have been made for; fixed: a level
 * taken as it is: kept from an earlier build, or built by hand); pool: accepted candidates { kind, tier, seed, q, fp,
 * motifs, shapes, ceil, top1, drop }. `exclude`: keys (kind:seed) not to take. Returns the chosen candidates in slot
 * order (null where the pool ran out). The value of a candidate looks only at the last levels, so candidates are
 * sorted by it and the twin check (against the whole campaign) runs on the best ones until one passes.
 */
export const keyOf = (c) => c.kind + ':' + c.seed;
export function assemble(slots, pool, { exclude = new Set(), cfg = ASSEMBLY } = {}) {
  const byKind = new Map();
  for (const c of pool) { if (!byKind.has(c.kind)) byKind.set(c.kind, []); byKind.get(c.kind).push(c); }
  const chosen = [], used = new Set([...slots.filter((x) => x.fixed).map((x) => keyOf(x.fixed)), ...exclude]), out = [];
  const motifLast = new Map(); // motif -> index in chosen of its last use
  const group = (s) => s.chapter + (s.wave ?? '');
  slots.forEach((slot) => {
    const pick = (c) => {
      chosen.push(c);
      for (const m of c.motifs ?? []) motifLast.set(m, chosen.length - 1);
    };
    if (slot.fixed) { pick(slot.fixed); out.push(slot.fixed); return; }
    const mine = out.filter((c) => c && group(c) === group(slot));
    const inGroup = mine.filter((c) => c.tier === slot.tier);
    const showcase = (mine.length + 1) % cfg.showcaseEvery === 0;
    const prev = chosen[chosen.length - 1];
    const scored = [], soft = [];
    for (const c of byKind.get(slot.kind) ?? []) {
      if (used.has(keyOf(c))) continue;
      // how far a motif's last use is inside the gap (0..1), how far a shape is over its cap
      const motifOver = Math.max(0, ...(c.motifs ?? []).map((m) => (motifLast.has(m) ? 1 - (chosen.length - motifLast.get(m) - 1) / cfg.motifGap : 0)));
      const shapeOver = Math.max(0, ...(c.shapes ?? []).map((sh) => inGroup.filter((x) => (x.shapes ?? []).includes(sh)).length - cfg.shapeCap + 1));
      let v = showcase && c.q >= cfg.showcaseQ ? 1 + spectacle(c) : c.q;
      cfg.window.forEach((w, j) => {
        const x = chosen[chosen.length - 1 - j];
        if (x) v -= (w * Math.max(0, cfg.near - distance(c.fp, x.fp))) / cfg.near;
      });
      if (prev && (c.shapes ?? []).some((sh) => (prev.shapes ?? []).includes(sh))) v -= cfg.sameShape;
      if (prev && c.ceil && c.ceil === prev.ceil) v -= cfg.sameCeil;
      if (motifOver > 0 || shapeOver > 0) soft.push({ c, v: v - cfg.softMotif * motifOver - cfg.softShape * shapeOver });
      else scored.push({ c, v });
    }
    let best = null;
    for (const list of [scored, soft]) {
      list.sort((a, b) => b.v - a.v || a.c.seed - b.c.seed);
      for (const { c } of list) {
        if (chosen.some((x) => distance(c.fp, x.fp) < cfg.dup)) continue; // a twin: never, not even softly
        best = c;
        break;
      }
      if (best) break;
    }
    if (best) { best = { ...best, chapter: slot.chapter, wave: slot.wave, showcase }; used.add(keyOf(best)); pick(best); }
    out.push(best);
  });
  return out;
}

/** n casual games at the level's limit (other seeds than the judge's): { win, three, two } rates; for checks only. */
export function validate(def, n = 16, seed0 = 100003) {
  const L = loadLevel({ ...def, shots: Math.max(80, def.shots + 20) });
  let win = 0, three = 0, two = 0;
  for (let g = 0; g < n; g++) {
    const r = play(L, 'casual', seed0 + g * 104729);
    if (!r.won || r.shots > def.shots) continue;
    win++;
    const f = r.points + (def.shots - r.shots) * SHOT_BONUS;
    // stars: [one, two, three] (the older levels had [two, three])
    if (f >= def.stars[def.stars.length - 1]) three++;
    if (f >= def.stars[def.stars.length - 2]) two++;
  }
  return { win: win / n, three: three / n, two: two / n };
}
