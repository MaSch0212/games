// The campaign's plan (spec "Campaign"): a chapter per feature, each a few levels that teach it alone and then Easy up
// to Hard or Expert with everything met so far; a challenge chapter; then a tail of Hard to Master levels. The build
// (tools/hive/build-levels.mjs) fills each slot with a generated level and keeps it by its key.
import { clueMix } from './features.js';

/** The chapters in play order: the help card each opens with and the features it adds. */
export const CHAPTERS = [
  { id: 'basics', adds: ['count'] },
  { id: 'radius', adds: ['radius'] },
  { id: 'line', adds: ['line'] },
  { id: 'together', adds: ['together'] },
  { id: 'apart', adds: ['apart'] },
  { id: 'hidden', adds: ['hidden'] },
  { id: 'lineRun', adds: ['lineRun'] },
  { id: 'hole', adds: ['hole'] },
  { id: 'patch', adds: ['patch'] },
  { id: 'challenge', adds: [] },
];

/** Board sizes per tier (smaller to larger within a chapter). */
export const SIZES = {
  1: [[7, 5], [8, 6], [10, 7], [12, 8]],
  2: [[10, 7], [12, 8], [14, 9]],
  3: [[14, 9], [16, 10], [18, 10]],
  4: [[18, 10], [20, 11], [22, 12]],
  5: [[22, 12], [26, 14], [33, 17]],
};
const TEACH = [[8, 6], [9, 7], [10, 7]];
/** Tiers of each feature chapter after its teaching levels. */
const STEPS = {
  basics: [1, 1, 1, 2, 2],
  radius: [1, 2, 2, 3, 3],
  line: [1, 2, 2, 3, 3],
  together: [2, 2, 3, 3],
  apart: [2, 3, 3, 4],
  hidden: [2, 3, 3, 4],
  lineRun: [2, 3, 3, 4],
  hole: [2, 3, 3, 4, 4],
  patch: [1, 2, 2, 3, 3],
};
const CHALLENGE = [3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5];
/**
 * The longest par a campaign level may have (s): most levels are short. Only the long slots (`long: true`, about 5 %, in
 * the finale: the challenge's last level and Masters of the tail as the share allows, on the biggest board) may run longer.
 */
export const PAR_MAX = 600;

/**
 * The tail's tier at `i` of `n`: mostly Medium and Hard, as the owner asked (Hard the most, as in Sokoban), Expert coming
 * in after the first fifth and Master from the middle on, the most of both at the end; every sixth level a breather
 * (Medium, then Hard, by turns) as a pause from the hard ones. At the full tail (TAIL) the campaign has about 20 Easy,
 * 165 Medium, 275 Hard, 150 Expert and 100 Master levels.
 */
export function tailTier(i, n) {
  if (i % 6 === 5) return Math.floor(i / 6) % 2 === 0 ? 2 : 3;
  const p = i / Math.max(1, n);
  const pool = p < 0.2 ? [2, 2, 3, 2, 3] : p < 0.45 ? [3, 2, 3, 4, 3] : p < 0.7 ? [3, 4, 3, 4, 5] : [4, 5, 3, 4, 5];
  return pool[(i - Math.floor(i / 6)) % 5];
}

/** The tail's length for a campaign as long as Sokoban's (710 levels). */
export const TAIL = 637;

/** Where the other tilings come in: an intro level right after the chapter named. */
const TILING_AFTER = { oct: 'together', blocks: 'hidden' };

/**
 * The slots in play order: { key, chapter, tier, w, h, features, teach?, tiling?, long? }. `tail` adds that many Hard to Master
 * levels after the challenge (all features, sizes and tiers mixed by a fixed pattern). w and h are hexagon sizes: a
 * tiling slot's board is the one standing in for it (sizes.js).
 */
export function campaignSlots(tail = 0) {
  return withTilings(hexSlots(tail));
}

/**
 * Octagons and blocks sprinkled in: each enters with an Easy intro of counts on its own after its chapter; then, counting
 * the levels after an intro that teach nothing, octagons at every tenth from the fifth and, once blocks are in, blocks at
 * every tenth from the tenth (about 10 %, then 20 %), never two in a row nor right after a teaching level (it waits for
 * the next slot). A tiling slot's key gets the tiling's name (a slot of its own: its level is made anew, the others
 * stay).
 */
function withTilings(hex) {
  const out = [];
  let k = -1, j = -1, due = null;
  for (const [i, slot] of hex.entries()) {
    const prev = out[out.length - 1];
    if (!slot.teach && k >= 0 && j < 0 && k++ % 10 === 4) due = 'oct';
    else if (!slot.teach && j >= 0) { const m = j++ % 10; if (m === 4 || m === 9) due = m === 4 ? 'oct' : 'blocks'; }
    // a due tiling waits for a slot that follows neither a teaching level (a new clue is practised on hexagons first)
    // nor another tiling
    const tiling = due && !slot.teach && !prev?.teach && !prev?.tiling ? due : null;
    if (tiling) due = null;
    out.push(tiling ? { ...slot, key: `${slot.key}-${tiling}`, tiling } : slot);
    for (const [t, after] of Object.entries(TILING_AFTER)) {
      if (slot.chapter !== after || hex[i + 1]?.chapter === after) continue;
      out.push({ key: `${t}-intro`, chapter: after, tier: 1, w: TEACH[1][0], h: TEACH[1][1], features: ['count'], tiling: t });
      if (t === 'oct') k = 0; else j = 0;
    }
  }
  return out;
}

function hexSlots(tail) {
  const slots = [];
  const have = [];
  for (const ch of CHAPTERS) {
    have.push(...ch.adds);
    const features = [...have];
    if (ch.id === 'challenge') {
      CHALLENGE.forEach((tier, i) => {
        const sizes = SIZES[tier], last = i >= CHALLENGE.length - 2;
        const [w, h] = last ? [33, 17] : sizes[i % sizes.length];
        // the finale has nearly every clue: a mix per level, now and then one or two left out
        slots.push({ key: `challenge-${i + 1}`, chapter: ch.id, tier, w, h, features: clueMix(`challenge-${i + 1}`), ...(i === CHALLENGE.length - 1 ? { long: true } : {}) });
      });
      continue;
    }
    // teaching levels: tiny, Easy (Medium for what needs two clues together), only this chapter's feature besides counts
    if (ch.id === 'basics') {
      [[7, 5], [8, 6]].forEach(([w, h], i) => slots.push({ key: `basics-t${i + 1}`, chapter: ch.id, tier: 1, w, h, features: ['count'] }));
    } else {
      const feat = ch.adds[0];
      const base = feat === 'lineRun' || feat === 'hole' ? ['count', 'line', feat] : ['count', feat];
      const tier = feat === 'hidden' || feat === 'lineRun' || feat === 'hole' ? 2 : 1;
      [0, 1].forEach((i) => slots.push({ key: `${ch.id}-t${i + 1}`, chapter: ch.id, tier, w: TEACH[i][0], h: TEACH[i][1], features: base, teach: feat }));
    }
    const steps = STEPS[ch.id];
    steps.forEach((tier, i) => {
      const sizes = SIZES[tier];
      const [w, h] = sizes[Math.min(sizes.length - 1, Math.floor((i / steps.length) * sizes.length))];
      slots.push({ key: `${ch.id}-${i + 1}`, chapter: ch.id, tier, w, h, features });
    });
  }
  const all = [...have];
  for (let i = 0; i < tail; i++) {
    const tier = tailTier(i, tail);
    const sizes = SIZES[tier];
    // a Master is a long one, on the biggest board, while the long ones so far are fewer than 5 % of the levels so far
    const long = tier === 5 && slots.filter((x) => x.long).length + 1 <= Math.round((slots.length + 1) * 0.05);
    const [w, h] = long ? [33, 17] : sizes[(i * 7 + 3) % sizes.length];
    // nearly every clue: a mix per level, now and then one or two left out
    const features = clueMix(`tail-${i + 1}`).filter((f) => all.includes(f));
    slots.push({ key: `tail-${i + 1}`, chapter: 'tail', tier, w, h, features, ...(long ? { long: true } : {}) });
  }
  return slots;
}
