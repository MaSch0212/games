// The campaign's plan (docs/hive-difficulty.md, "The campaign's shape"): an introduction that teaches, then a main part
// with everything mixed. The build (tools/hive/build-levels.mjs) fills each slot with a generated level and keeps it by
// its key.
//
// The introduction: a chapter per clue, each two lessons that teach it alone and then a few Easy and Medium levels
// with every clue met so far, on small hexagon boards; right after the basics the three techniques Medium asks for,
// two lessons each; at its end octagons and blocks, a chapter each. No Hard.
// The main part: from Easy up again, every clue mixed. Hard after a short warm-up, Expert from about 40 % of the
// campaign, Master only in its last 15 % and about one level in eight there; every sixth level a breather. Two
// lessons per technique stand right before the first level of the difficulty that asks for it (Hard: shared caps,
// one holds two; Expert: three clues). Octagons and blocks are one level in ten each, a difficulty lower.
// The plan goes by turns (difficulty, board size, tiling), and the turns meet every 30 levels: played in that order, the
// campaign felt as if its levels came again. So the main part is played in an order of its own (mixed): within short
// stretches the levels change places. A slot keeps its key, so its level and the players' results on it stay.
import { clueMix } from './features.js';
import { makeRng, shuffle } from './random.js';

/** How many levels the campaign has (as many as Crates'). */
export const LENGTH = 710;

/** Board sizes per tier (hexagon sizes; smaller to larger). */
export const SIZES = {
  1: [[7, 5], [8, 6], [10, 7], [12, 8]],
  2: [[10, 7], [12, 8], [14, 9]],
  3: [[14, 9], [16, 10], [18, 10]],
  4: [[18, 10], [20, 11], [22, 12]],
  5: [[22, 12], [26, 14], [33, 17]],
};
/** A lesson's board: tiny. */
const TEACH = [[8, 6], [9, 7], [10, 7]];
/** The introduction's boards per tier: small. */
const SMALL = { 1: [[8, 6], [10, 7]], 2: [[10, 7], [12, 8]] };
/**
 * The longest par a campaign level may have (s): most levels are short. Only the long slots (`long: true`: the Masters
 * of the last twentieth, on the biggest board) may run longer.
 */
export const PAR_MAX = 600;

/**
 * The introduction's chapters in play order. adds: the clue it brings (its help card opens the chapter). steps: the
 * tiers of its levels after the lessons. tiling: a chapter on octagons or blocks. techs: lessons on techniques.
 */
export const CHAPTERS = [
  { id: 'basics', adds: ['count'], steps: [1, 1, 1] },
  { id: 'medium', adds: [], techs: 2, steps: [2, 2, 2] },
  { id: 'radius', adds: ['radius'], steps: [1, 1, 2, 2] },
  { id: 'line', adds: ['line'], steps: [1, 1, 2, 2] },
  { id: 'together', adds: ['together'], steps: [1, 2, 2] },
  { id: 'apart', adds: ['apart'], steps: [1, 2, 2] },
  { id: 'hidden', adds: ['hidden'], steps: [2, 2, 2] },
  { id: 'lineRun', adds: ['lineRun'], steps: [2, 2, 2] },
  { id: 'hole', adds: ['hole'], steps: [2, 2, 2] },
  { id: 'patch', adds: ['patch'], steps: [1, 1, 2, 2] },
  { id: 'oct', adds: [], tiling: 'oct', steps: [1, 1, 2] },
  { id: 'blocks', adds: [], tiling: 'blocks', steps: [1, 1, 2] },
];

/**
 * The techniques taught by lessons of their own (core/tips.js TECHS), by the tier that first asks for them: two
 * levels each, one per variation where it has two (VARIANTS). One clue is the basics' own lessons; together and
 * apart come with their clues' chapters.
 */
export const TECH_LESSONS = {
  2: [['inside', ['same', 'more']], ['left', ['none', 'all']], ['count', ['rest', 'fill']]],
  3: [['overlap', ['numbers', 'line']], ['holds', ['used', 'used']]],
  4: [['three', ['chain', 'knot']]],
};
/** The order the techniques are taught in: a lesson may ask for those before its own, never for a later one. */
const TAUGHT = ['single', 'run', 'inside', 'left', 'count', 'overlap', 'holds', 'three'];

/**
 * The lessons on the techniques of `tier`: { key, chapter, tier, w, h, features, lesson, variant, allow }. A lesson's
 * level asks for its technique (in that variation when one can be found) and for none taught later (`allow`).
 */
function techLessons(tier, chapter) {
  return TECH_LESSONS[tier].flatMap(([tech, variants]) => variants.map((variant, i) => ({
    key: `tech-${tech}-${i + 1}`, chapter, tier, w: TEACH[i][0], h: TEACH[i][1],
    // (a line clue among the two takes line clues)
    features: variant === 'line' ? ['count', 'line'] : ['count'],
    lesson: tech, variant, allow: TAUGHT.slice(0, TAUGHT.indexOf(tech) + 1).filter((t) => t !== 'run'),
  })));
}

/**
 * The main part's tier at `i` of `n`, `before` levels into the campaign (the phases go by the place in the whole
 * campaign). Every sixth level is a breather, easier than its neighbours. The last level is a Master.
 */
export function mainTier(i, n, before = 0) {
  if (i === n - 1) return 5;
  if (i === n - 2) return 3; // (a breath before the finale)
  const q = (before + i) / Math.max(1, before + n);
  const turn = Math.floor(i / 6) % 2;
  if (i % 6 === 5) return q < 0.3 ? 1 : q < 0.62 ? 1 + turn : q < 0.85 ? 2 : 2 + turn;
  const k = i - Math.floor(i / 6);
  // the last 15 %: Master about one level in eight
  if (q >= 0.85) return k % 7 === 6 ? 5 : [4, 3, 4, 4, 3, 4][k % 6];
  const pool = q < 0.13 ? [1, 2, 1, 2, 2] : q < 0.24 ? [2, 2, 3, 2, 3] : q < 0.4 ? [3, 2, 3, 3, 2] : q < 0.62 ? [3, 4, 2, 3, 2] : [3, 4, 3, 4, 3];
  return pool[k % 5];
}

/**
 * The introduction's slots: { key, chapter, tier, w, h, features, teach?, lesson?, variant?, allow?, tiling? }. A
 * lesson is a slot with `teach` (a clue), or `lesson` (a technique, with the techniques it may ask for in `allow`; or
 * a tiling's intro).
 */
function introSlots() {
  const slots = [], have = [];
  for (const ch of CHAPTERS) {
    have.push(...ch.adds);
    const all = [...have];
    if (ch.id === 'basics') {
      // the first two levels: one clue, in its two variations
      [['full', [7, 5]], ['need', [8, 6]]].forEach(([variant, [w, h]], i) => slots.push({ key: `basics-t${i + 1}`, chapter: ch.id, tier: 1, w, h, features: ['count'], lesson: 'single', variant, allow: ['single'] }));
    } else if (ch.techs) {
      slots.push(...techLessons(ch.techs, ch.id));
    } else if (ch.tiling) {
      // an intro of counts on its own, as easy as its tiling gets
      slots.push({ key: `${ch.id}-intro`, chapter: ch.id, tier: 1, w: TEACH[1][0], h: TEACH[1][1], features: ['count'], tiling: ch.tiling, lesson: ch.id });
    } else {
      // two lessons: tiny, Easy (Medium for what needs two clues together), only this chapter's clue besides counts
      const feat = ch.adds[0];
      const base = feat === 'lineRun' || feat === 'hole' ? ['count', 'line', feat] : ['count', feat];
      const tier = feat === 'hidden' || feat === 'lineRun' || feat === 'hole' ? 2 : 1;
      [0, 1].forEach((i) => slots.push({ key: `${ch.id}-t${i + 1}`, chapter: ch.id, tier, w: TEACH[i][0], h: TEACH[i][1], features: base, teach: feat }));
    }
    ch.steps.forEach((tier, i) => {
      const sizes = SMALL[tier];
      const [w, h] = sizes[Math.min(sizes.length - 1, Math.floor((i / ch.steps.length) * sizes.length))];
      // (a tiling's first level after its intro: counts and line clues only)
      const features = ch.id === 'medium' ? ['count'] : ch.tiling && i === 0 ? ['count', 'line'] : all;
      slots.push({ key: `${ch.id}-${i + 1}`, chapter: ch.id, tier, w, h, features, ...(ch.tiling ? { tiling: ch.tiling } : {}) });
    });
  }
  return slots;
}

/** How many levels in a row change places among each other: a player who won all of a stretch has still won all of it. */
export const STRETCH = 12;
/** How a level looks before it is played: its difficulty, board size and tiling. */
const look = (s) => `${s.tier} ${s.w}x${s.h} ${s.tiling ?? ''}`;

/**
 * The main part's slots in the order they are played. Lessons, the first level after them (it is the first of the
 * difficulty they are for) and the last two levels keep their places; what stands between those is cut into stretches. Of
 * many orders of a stretch the one is taken that looks least like what came before: like the level 20 to 40 or 60 levels
 * ago, or like its neighbours (the same look, two of a tiling, two Easy ones or two Masters in a row).
 */
function mixed(slots) {
  const out = slots.slice(), rng = makeRng(20261228);
  const fixed = (i) => i >= slots.length - 2 || !!slots[i].lesson || !!slots[i - 1]?.lesson;
  const cost = (i) => {
    const s = out[i], a = out[i - 1], b = out[i - 2];
    let c = 0;
    for (let d = 20; d <= 40; d++) if (out[i - d] && look(out[i - d]) === look(s)) c += d === 30 ? 3 : 0.3;
    if (out[i - 60] && look(out[i - 60]) === look(s)) c += 2;
    if (!a) return c;
    if (look(a) === look(s)) c += 4;
    if (a.tier === s.tier && b?.tier === s.tier) c += 3;
    if (s.tiling && a.tiling) c += 20;
    if (s.tiling && b?.tiling === s.tiling) c += 5;
    if ((s.tier === 5 && a.tier === 5) || (s.tier === 1 && a.tier === 1)) c += 6;
    return c;
  };
  for (let from = 0; from < slots.length;) {
    if (fixed(from)) { from++; continue; }
    let to = from;
    while (to < slots.length && to - from < STRETCH && !fixed(to)) to++;
    const own = slots.slice(from, to);
    let best = null, least = Infinity;
    for (let k = 0; k < 300; k++) {
      shuffle(rng, own).forEach((s, j) => { out[from + j] = s; });
      let c = 0;
      for (let i = from; i < to; i++) c += cost(i);
      if (c < least) { least = c; best = own.slice(); }
    }
    best.forEach((s, j) => { out[from + j] = s; });
    from = to;
  }
  return out;
}

/**
 * The slots in play order: the introduction, then the main part up to `length` levels in all. w and h are hexagon
 * sizes: a tiling slot's board is the one standing in for it (sizes.js). A slot of the main part on octagons or blocks
 * has the tiling's name after its key; a key's number is its place in the plan, not in play (mixed).
 */
export function campaignSlots(length = LENGTH) {
  const slots = introSlots();
  const before = slots.length;
  const lessons = [3, 4].reduce((n, t) => n + techLessons(t, 'main').length, 0);
  const n = Math.max(0, length - before - lessons);
  const taught = new Set();
  for (let i = 0; i < n; i++) {
    // octagons at every tenth level from the fifth, blocks from the tenth (about a fifth of the main part), a
    // difficulty lower: their difficulty is also seeing a cell's neighbours
    const tiling = i % 10 === 4 ? 'oct' : i % 10 === 9 ? 'blocks' : null;
    const asked = mainTier(i, n, before);
    const tier = tiling ? Math.max(1, asked - 1) : asked;
    // the lessons of a difficulty's techniques, right before its first level
    for (const t of [3, 4]) if (tier >= t && !taught.has(t)) { taught.add(t); slots.push(...techLessons(t, 'main')); }
    const sizes = SIZES[tier];
    // the Masters of the last twentieth are the long ones, on the biggest board
    const long = tier === 5 && i >= n * 0.95;
    const [w, h] = long ? [33, 17] : sizes[(i * 7 + 3) % sizes.length];
    // nearly every clue: a mix per level, now and then one or two left out
    const key = `main-${i + 1}${tiling ? '-' + tiling : ''}`;
    slots.push({ key, chapter: 'main', tier, w, h, features: clueMix(`main-${i + 1}`), ...(tiling ? { tiling } : {}), ...(long ? { long: true } : {}) });
  }
  return [...slots.slice(0, before), ...mixed(slots.slice(before))];
}

/** Where the introduction ends: the index of the main part's first level. */
export const introLength = () => introSlots().length;
