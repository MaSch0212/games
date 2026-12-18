// Bubbles: the campaign as a sequence chosen from a pool of accepted candidates (docs/bubbles-generator.md): best
// quality first, with a penalty for looking like the last three levels, no twins anywhere, caps on motifs and shapes,
// and a showcase level every 5th of a chapter. Deterministic: ties go to the lower seed. Also validate(): casual games
// on a finished level, with seeds of their own (the star lines were set on other games).
import { loadLevel, SHOT_BONUS } from '../../web/src/bubbles/core/engine.js';
import { play } from '../../web/src/bubbles/core/judge.js';
import { distance } from './fingerprint.mjs';

export const ASSEMBLY = {
  dup: 0.12, // closer than this (fingerprint distance) to ANY level of the campaign: a twin, never taken
  near: 0.3, // closer than this to one of the last levels costs (linear), with these weights for the last 1, 2, 3
  window: [0.5, 0.3, 0.2],
  motifCap: 2, // a motif at most twice in the campaign...
  motifGap: 8, // ...and never within 8 levels of its last use
  shapeCap: 2, // an asymmetric shape (lean, sweep, ...) at most twice per chapter and tier
  sameShape: 0.25, sameCeil: 0.15, // the cost of repeating the previous level's shape / ceiling style
  showcaseEvery: 5, showcaseQ: 0.75, // every 5th level of a chapter: the most spectacular of quality >= 0.75
};
/** How spectacular a level is: its biggest shot and its drops. */
export const spectacle = (c) => Math.min(1, c.top1 / 0.45) * 0.6 + Math.min(1, c.drop / 0.6) * 0.4;

/**
 * slots: [{ chapter, tier, kind, fixed? }] (kind: what a candidate must have been made for; fixed: a level kept from
 * an earlier build, taken as it is); pool: accepted candidates { kind, tier, seed, q, fp, motifs, shapes, ceil, top1,
 * drop }. `exclude`: keys (kind:seed) not to take. Returns the chosen candidates in slot order (null where the pool ran
 * out).
 */
export const keyOf = (c) => c.kind + ':' + c.seed;
export function assemble(slots, pool, { exclude = new Set(), cfg = ASSEMBLY } = {}) {
  const chosen = [], used = new Set([...slots.filter((x) => x.fixed).map((x) => keyOf(x.fixed)), ...exclude]), out = [];
  const motifUse = (m) => chosen.filter((x) => (x.motifs ?? []).includes(m)).length;
  const motifLast = (m) => { for (let k = chosen.length - 1; k >= 0; k--) if ((chosen[k].motifs ?? []).includes(m)) return chosen.length - k; return Infinity; };
  slots.forEach((slot) => {
    if (slot.fixed) { chosen.push(slot.fixed); out.push(slot.fixed); return; }
    const inChapter = out.filter((c) => c && c.chapter === slot.chapter && c.tier === slot.tier);
    const showcase = (out.filter((c) => c && c.chapter === slot.chapter).length + 1) % cfg.showcaseEvery === 0;
    const prev = chosen[chosen.length - 1];
    let best = null, bv = -Infinity;
    for (const c of pool) {
      if (c.kind !== slot.kind || used.has(keyOf(c))) continue;
      if ((c.motifs ?? []).some((m) => motifUse(m) >= cfg.motifCap || motifLast(m) <= cfg.motifGap)) continue;
      if ((c.shapes ?? []).some((s) => inChapter.filter((x) => (x.shapes ?? []).includes(s)).length >= cfg.shapeCap)) continue;
      let twin = false;
      for (const x of chosen) if (distance(c.fp, x.fp) < cfg.dup) { twin = true; break; }
      if (twin) continue;
      let v = showcase && c.q >= cfg.showcaseQ ? 1 + spectacle(c) : c.q;
      cfg.window.forEach((w, j) => {
        const x = chosen[chosen.length - 1 - j];
        if (x) v -= (w * Math.max(0, cfg.near - distance(c.fp, x.fp))) / cfg.near;
      });
      if (prev && (c.shapes ?? []).some((s) => (prev.shapes ?? []).includes(s))) v -= cfg.sameShape;
      if (prev && c.ceil && c.ceil === prev.ceil) v -= cfg.sameCeil;
      if (v > bv || (v === bv && c.seed < best.seed)) { bv = v; best = c; }
    }
    if (best) { best = { ...best, chapter: slot.chapter, showcase }; used.add(keyOf(best)); chosen.push(best); }
    out.push(best);
  });
  return out;
}

/** n casual games at the level's limit (other seeds than the judge's): { win, three, two } rates; for checks only. */
export function validate(def, n = 16, seed0 = 100003) {
  const L = loadLevel({ ...def, shots: 80 });
  let win = 0, three = 0, two = 0;
  for (let g = 0; g < n; g++) {
    const r = play(L, 'casual', seed0 + g * 104729);
    if (!r.won || r.shots > def.shots) continue;
    win++;
    const f = r.points + (def.shots - r.shots) * SHOT_BONUS;
    if (f >= def.stars[1]) three++;
    if (f >= def.stars[0]) two++;
  }
  return { win: win / n, three: three / n, two: two / n };
}
