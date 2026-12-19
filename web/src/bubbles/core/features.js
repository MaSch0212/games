// Bubbles: the special features. What a feature level asks for per tier, and the chapter layout of the campaign
// (tools/bubbles/build-levels.mjs builds it; generator.js makes each level). Plain JS, deterministic from the seed.
import * as E from './engine.js';

/**
 * The campaign's chapters in play order (2026-12-19): the basics, then one chapter per special bubble, the fireflies
 * goal and the power meter. Each starts with HAND levels built by hand (tools/bubbles/levels/tutorials.json), then
 * CHAPTER_TIERS generated ones; then the waves (WAVES), every special mixed.
 */
export const CHAPTERS = ['basics', 'stone', 'blast', 'bomb', 'breaker', 'wild', 'pegs', 'cloud', 'turn', 'countdown', 'chameleon', 'ice', 'clear', 'paint', 'key', 'firefly', 'powers'];
/** The special bubbles (a level has 0 to 3 of them), in the order the campaign brings them. */
export const SPECIALS = CHAPTERS.filter((c) => !['basics', 'firefly', 'powers'].includes(c));

/**
 * How each special is used in a level (2026-12-18: a level has 0 to 3 specials, docs/bubbles-generator.md "Several
 * specials in a level"). Per tier (Easy..Master) as [min, max]:
 *   main   how many the level asks for when it is the level's main special (the first of its list)
 *   side   how many when it is a second or third special
 *   heavy  { chance, main, size }: the share of levels (per tier) where the main special is the show, its counts then,
 *          and how much bigger the board is made (many blasts clear a board fast: par fell under the tier's window)
 *   keep   the share of the main count asked for that must be left after the prune (at least one): a heavy level
 *          pruned down to one blast is not a blast level any more
 *   use    the share of the main special's cells the solution must set off once the level holds 3 or more of them
 *          (ice: melted, glass: tinted, blasts: gone off); see specials.js usage()
 * Fewer survive the prune than are asked for (round 2: blast 1.3-1.9 of 1-2 asked, breaker 1.1-1.4, rainbow 2.0-2.3 of
 * 1-3). The placement rules of each (adjacency, clusters, spacing) are specials.js PLACE.
 */
export const PROFILE = {
  // a look and a shield: they never pop, so they cost no shot, and they are not pruned (the greedy gap judges them);
  // many stones read as a rock face, so a heavy level has up to 12 on Master (PLACE.stone.heavyApart lets them sit closer)
  stone: { main: [[2, 3], [2, 4], [3, 5], [3, 6], [4, 7]], side: [[1, 2], [1, 2], [2, 3], [2, 4], [2, 4]],
    heavy: { chance: [0, 0.2, 0.3, 0.3, 0.35], main: [[3, 4], [4, 6], [5, 8], [6, 10], [8, 12]] } },
  // fun in chains: one shot sets off two to five at once (PLACE.blast.chain). A heavy level has several chains,
  // up to 10 blasts on Master; half of what was asked must survive the prune, and half of them must go off
  blast: { main: [[1, 2], [2, 3], [2, 3], [2, 4], [3, 5]], side: [[1, 1], [1, 2], [1, 2], [1, 3], [2, 3]],
    heavy: { chance: [0, 0.25, 0.3, 0.35, 0.4], main: [[3, 4], [4, 6], [4, 7], [5, 9], [6, 10]], size: 1.2 }, keep: 0.5, use: 0.5 },
  // a whole row gone is the biggest shot of a level: one or two, and the shortest solution rarely needs them anyway
  breaker: { main: [[1, 1], [1, 2], [1, 2], [1, 2], [2, 2]], side: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 2]] },
  // a combo of two or three colours is a near-win shot on a small board: few
  wild: { main: [[1, 2], [1, 3], [2, 3], [2, 3], [2, 3]], side: [[1, 1], [1, 1], [1, 1], [1, 2], [1, 2]] },
  // more pegs block the view and make aiming a chore
  pegs: { main: [[1, 1], [1, 2], [2, 2], [2, 2], [2, 3]], side: [[1, 1], [1, 1], [1, 1], [1, 2], [1, 2]] },
  // one: it pops a quarter of a small board
  bomb: { main: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 1]], side: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 1]] },
  // each holds a mass until a shot lands beside it; never two side by side (they would hold each other for good)
  cloud: { main: [[1, 1], [1, 2], [1, 2], [2, 2], [2, 3]], side: [[1, 1], [1, 1], [1, 1], [1, 2], [1, 2]] },
  // a line across the board, turning every shot: two at most, else the board is cut to ribbons
  turn: { main: [[1, 1], [1, 2], [1, 2], [2, 2], [2, 2]], side: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 2]] },
  // each one asks for a shot in time; three deadlines at once is a chore, and a missed one walls in its neighbours
  countdown: { main: [[1, 1], [1, 2], [2, 2], [2, 3], [2, 3]], side: [[1, 1], [1, 1], [1, 1], [1, 2], [1, 2]] },
  // timing puzzles: a few spread out read well; side by side they swap together and look like noise
  chameleon: { main: [[1, 2], [1, 2], [2, 3], [2, 4], [3, 5]], side: [[1, 1], [1, 2], [1, 2], [1, 2], [2, 3]] },
  // counted in cells, in clusters (a cluster melts at once, so clusters stay apart: each wants its own pop). Ice is
  // a frozen bubble, two steps where there was one: a level can hold a lot of it, up to 20 cells on Master
  ice: { main: [[2, 3], [3, 5], [4, 7], [5, 8], [6, 10]], side: [[1, 2], [2, 3], [2, 4], [3, 5], [3, 6]],
    heavy: { chance: [0.25, 0.35, 0.4, 0.4, 0.45], main: [[4, 6], [6, 9], [8, 13], [10, 16], [12, 20]] }, keep: 0.5, use: 0.5 },
  // glass, counted in cells, in small panes of 1 or 2: the player colours it by choosing what pops beside it.
  // Like ice it can be a lot; glass falls untinted more often than ice falls frozen (a pop beside ice of any colour
  // melts it, glass needs a coloured one), so 40 % tinted counts as used
  clear: { main: [[1, 2], [2, 3], [2, 4], [3, 5], [4, 6]], side: [[1, 1], [1, 2], [1, 2], [2, 3], [2, 4]],
    heavy: { chance: [0.25, 0.35, 0.4, 0.4, 0.45], main: [[3, 5], [4, 7], [6, 10], [8, 13], [10, 16]] }, keep: 0.5, use: 0.4 },
  // a splash recolours up to 18 bubbles: one or two buckets, their splashes apart
  paint: { main: [[1, 1], [1, 1], [1, 1], [1, 2], [1, 2]], side: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 1]] },
  // keys with their locks (PLACE.key.locks; one lock when the key is a side special): a key is a goal of its own
  key: { main: [[1, 1], [1, 1], [1, 1], [1, 2], [1, 2]], side: [[1, 1], [1, 1], [1, 1], [1, 1], [1, 1]] },
  // the goal, not one of the three: free them all
  firefly: { main: [[4, 5], [5, 6], [5, 7], [6, 8], [7, 9]], side: [[4, 5], [5, 6], [5, 7], [6, 8], [7, 9]] },
};
/**
 * How much bigger the board is made per special past the first (the fireflies count when the level has specials too),
 * per tier: specials make a board easier, and "par low" was the main reject from Expert up for two or three of them.
 */
export const MULTI_SIZE = [0, 0.06, 0.1, 0.12, 0.12];
/**
 * Pairs of specials a level should not ask for together, with the tiers (1 Easy to 5 Master) where they fail: under
 * 10 % of candidates accepted or over 12 s per accepted level on one core (measured 2026-12-18, n = 20 to 30 per tier,
 * docs/bubbles-generator.md). Paint is a loner: its bucket is rarely what the shortest solution needs, and beside
 * another special that clears or recolours (blasts, breakers, rainbows, ice, glass, countdowns) the prune takes it
 * away. Every pair not listed (and every single special) passed at every tier measured. For the campaign's choice of
 * combos; candidate() does not refuse them (measure.mjs must still measure them).
 * @type {[string, string, number[]][]}
 */
export const AVOID_TOGETHER = [
  ['paint', 'blast', [1, 2, 3, 4, 5]], ['paint', 'breaker', [1, 2, 3, 4, 5]], ['paint', 'wild', [1, 2, 3, 4, 5]],
  ['paint', 'pegs', [3]], ['paint', 'turn', [3]], ['paint', 'countdown', [4]], ['paint', 'ice', [3]],
  ['paint', 'clear', [4, 5]],
  ['blast', 'pegs', [3]], ['blast', 'wild', [4]], ['wild', 'turn', [4, 5]], ['countdown', 'ice', [4]],
  ['breaker', 'turn', [4]], ['breaker', 'bomb', [5]], ['breaker', 'pegs', [5]], ['stone', 'pegs', [3]],
];
/**
 * Pairs that pass alone but fail with any third special at these tiers (rainbow and bomb with a third: "par low" on
 * Expert, 0 to 5 % of three-special candidates; 36 triples measured, the other failures were single cells at n = 20).
 * @type {[string, string, number[]][]}
 */
export const AVOID_IN_THREE = [['wild', 'bomb', [4]]];
/**
 * Pairs that fail with the fireflies at these tiers (blast + ice: 10 to 17 % accepted at 12 to 28 s from Hard up; ice
 * + glass on Expert 16 s; blast + cloud and key + cloud passed).
 * @type {[string, string, number[]][]}
 */
export const AVOID_WITH_FIREFLIES = [['blast', 'ice', [3, 4, 5]], ['ice', 'clear', [4]]];
/**
 * The specials of `list` go together at `tier` with the goal `goal`: no pair of AVOID_TOGETHER, of AVOID_IN_THREE
 * with a third special, of AVOID_WITH_FIREFLIES with the fireflies.
 * @param {string[]} list
 * @param {number} tier
 * @param {string | null} [goal]
 */
export const goTogether = (list, tier, goal = null) =>
  ![...AVOID_TOGETHER, ...(list.length >= 3 ? AVOID_IN_THREE : []), ...(goal === 'fireflies' ? AVOID_WITH_FIREFLIES : [])]
    .some(([a, b, tiers]) => tiers.includes(tier) && list.includes(a) && list.includes(b));
/** The most specials a level has (fireflies and the power meter aside). */
export const MAX_SPECIALS = 3;
/** How many of a special a level asks for as its main special, per tier as [min, max] (PROFILE's main). */
export const COUNT = Object.fromEntries(Object.entries(PROFILE).map(([k, p]) => [k, p.main]));
/** A countdown's number when the level starts, per tier as [min, max]: fewer shots on harder levels. */
export const COUNTDOWN = [[6, 8], [5, 7], [4, 6], [4, 5], [3, 5]];
/**
 * What a feature asks of compose, with a chance: stone levels get the stone-hook ceiling (stones in the ceiling row: a
 * look); row-breaker levels a full-width shape (rows of 5+ bubbles to put a breaker in).
 */
export const COMPOSE_FOR = { stone: { force: { ceil: 'hooks' }, chance: 0.4 }, breaker: { force: { layout: 'shape' }, chance: 0.6 } };
/** The tutorial level of a feature: fits on one screen, one special (pegs: one), shown early and worth the most. */
export const TUTORIAL = {
  maxRows: E.LOW_ROW + 1, // the whole level on the first screen
  rows: [8, 11],
  count: 1,
  within: 3, // the solution sets it off within its first `within` shots
  minShare: 0.3, // and that shot earns at least this share of the solution's points (or is its biggest shot)
};

/** Levels built by hand at the start of every chapter. */
export const HAND = 3;
/** The tiers of a chapter's generated levels, after its hand-built ones; from MIX_FROM on they add an earlier special. */
export const CHAPTER_TIERS = [1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4];
export const MIX_FROM = 8;
/** Generated levels of a chapter (by index) whose main special comes heavy, if it has a heavy style. */
export const CHAPTER_HEAVY = [6, 10];
/**
 * After the chapters: `count` waves of `size` levels, every special mixed. Each wave rises from easier to a hard end,
 * and every wave starts and ends a little harder than the one before (`rise`: the share of the score from the wave's
 * place in the campaign; `climb`: from the level's place in its wave; `jitter`: a little disorder).
 * Per level: 0 to 3 specials (`specials[n]` from the start to the end of the campaign), the fireflies goal, the
 * power meter, a heavy main special, a tall board (`tall`: its chance from the start to the end, and how much taller).
 */
export const WAVES = {
  count: 75, size: 25, rise: 0.75, climb: 0.45, jitter: 0.12,
  specials: [[0.14, 0.48, 0.28, 0.1], [0.08, 0.28, 0.38, 0.26]],
  fireflies: 0.14, powers: 0.2, heavy: 0.3, tall: { chance: [0, 0.25], size: [1.4, 2] },
};
/**
 * How many levels of each tier the whole campaign has: three times Sokoban's (74 / 101 / 225 / 200 / 110 of 710), as
 * Bubbles gives a third of Sokoban's points per level (server/internal/leaderboard/bubbles.go): finishing every level
 * is worth the same in both games.
 */
export const CAMPAIGN_TIERS = [222, 303, 675, 600, 330];

/**
 * The campaign's slots in play order: { chapter, wave?, tier, hand?, specials, goal, powers, heavy, tall, stones,
 * alts } (hand: the index of a hand-built level of the chapter; alts: simpler variants to fall back on, in order, when
 * the generator cannot make the slot's level). Deterministic from `seed`.
 */
export function campaignSlots(seed = 1) {
  let r = (seed * 2654435761) >>> 0;
  const u = () => { const [n, x] = E.rand(r); r = n; return x; };
  const slots = [];
  const heavyOk = (k) => !!PROFILE[k]?.heavy;
  // ---- the chapters ----
  CHAPTERS.forEach((chapter, ci) => {
    for (let k = 0; k < HAND; k++) slots.push({ chapter, tier: 1, hand: k });
    const earlier = SPECIALS.filter((k) => CHAPTERS.indexOf(k) < ci && k !== chapter);
    CHAPTER_TIERS.forEach((tier, i) => {
      const own = SPECIALS.includes(chapter) ? [chapter] : [];
      const s = { chapter, tier, specials: own, goal: chapter === 'firefly' ? 'fireflies' : null, powers: chapter === 'powers', heavy: false, tall: 1, stones: chapter !== 'basics' };
      if (i >= MIX_FROM && earlier.length) {
        // an earlier special that goes with this one at this tier, the most recent first, a different one each level
        const fit = earlier.filter((k) => goTogether([...own, k], tier, s.goal));
        if (fit.length) s.specials = [...own, fit[(((fit.length - 1 - (i - MIX_FROM)) % fit.length) + fit.length) % fit.length]];
      }
      if (own.length && heavyOk(chapter) && CHAPTER_HEAVY.includes(i)) s.heavy = true;
      slots.push(withAlts(s));
    });
  });
  // ---- the waves: tiers first (the campaign's counts exactly), then what each level has ----
  const left = [...CAMPAIGN_TIERS];
  for (const s of slots) left[s.tier - 1]--;
  if (left.some((n) => n < 0)) throw new Error('the chapters have more levels of a tier than the campaign');
  const W = WAVES, waves = [];
  for (let c = 0; c < W.count; c++) for (let j = 0; j < W.size; j++) {
    waves.push({ c, j, score: (c / (W.count - 1)) * W.rise + (j / (W.size - 1)) * W.climb + (u() - 0.5) * W.jitter });
  }
  if (waves.length !== left.reduce((a, b) => a + b, 0)) throw new Error('the waves do not fill the campaign');
  [...waves].sort((a, b) => a.score - b.score).forEach((w, k) => {
    let t = 0, acc = left[0];
    while (k >= acc) acc += left[++t];
    w.tier = t + 1;
  });
  const used = Object.fromEntries(SPECIALS.map((k) => [k, 0]));
  const lerp = (a, b, p) => a + (b - a) * p;
  for (const w of waves) {
    const p = w.c / (W.count - 1), tier = w.tier;
    const goal = u() < W.fireflies ? 'fireflies' : null, powers = u() < W.powers;
    const weights = W.specials[0].map((a, n) => lerp(a, W.specials[1][n], p));
    let n = 0, x = u() * weights.reduce((a, b) => a + b, 0);
    while (n < 3 && x >= weights[n]) x -= weights[n++];
    // the least used specials first (by chance among them), only ones that go together; the bomb never leads
    const list = [];
    for (let k = 0; k < n; k++) {
      const pool = SPECIALS.filter((s) => !list.includes(s) && goTogether([...list, s], tier, goal) && !(k === 0 && s === 'bomb'));
      if (!pool.length) break;
      const pick = pool.map((s) => ({ s, v: u() / (1 + used[s]) })).sort((a, b) => b.v - a.v)[0].s;
      list.push(pick);
      used[pick]++;
    }
    // heavy glass from Expert up and heavy blasts with two others are slow to find (docs/bubbles-generator.md)
    const heavy = !!list.length && heavyOk(list[0]) && u() < W.heavy && !(list[0] === 'clear' && tier >= 4) && !(list[0] === 'blast' && list.length === 3);
    const tallU = u(), tall = goal !== 'fireflies' && tallU < lerp(W.tall.chance[0], W.tall.chance[1], p)
      ? Math.round(lerp(W.tall.size[0], W.tall.size[1], u()) * 5) / 5 : 1;
    slots.push(withAlts({ chapter: 'mixed', wave: w.c + 1, tier, specials: list, goal, powers, heavy, tall, stones: true }));
  }
  return slots;
}

/** A slot with its fallbacks: without the tall board, then not heavy, then one special fewer each time. */
function withAlts(s) {
  const alts = [];
  let a = s;
  const add = (b) => { a = b; alts.push(b); };
  if (a.tall > 1) add({ ...a, tall: 1 });
  if (a.heavy) add({ ...a, heavy: false });
  while (a.specials.length > 1) add({ ...a, specials: a.specials.slice(0, -1) });
  return { ...s, alts: alts.map(({ alts: _, ...b }) => b) };
}

/**
 * What a level with the specials `list` asks for (the first is the main special): { want: { [kind]: n } in the list's
 * order (fireflies first when `goal` is 'fireflies'), style: { [kind]: 'main' | 'heavy' | 'side' } }. Counts from
 * PROFILE, each kind drawing from a seed stream of its own; `counts` overrides a kind's count; `heavy` true / false
 * forces or forbids the main special's heavy style (null: PROFILE's chance, but never for a kind whose count is given);
 * a tutorial asks for TUTORIAL.count.
 * @param {string[]} list
 * @param {number} tier
 * @param {number} seed
 * @param {{ counts?: Record<string, number>, heavy?: boolean | null, tutorial?: boolean, goal?: string | null,
 *   main?: string | null }} [opts]
 * @returns {{ want: Record<string, number>, style: Record<string, string> }}
 */
export function wantList(list, tier, seed, { counts = {}, heavy = null, tutorial = false, goal = null, main = list[0] } = {}) {
  const u = (kind, salt) => E.rand(((seed * 2246822519) ^ Math.imul(hashKind(kind) + salt, 0x9e3779b9)) >>> 0)[1];
  const draw = ([a, b], kind) => a + Math.floor(u(kind, 1) * (b - a + 1));
  const want = {}, style = {};
  if (goal === 'fireflies') { want.firefly = counts.firefly ?? (tutorial && main === 'firefly' ? TUTORIAL.count : draw(PROFILE.firefly.main[tier - 1], 'firefly')); style.firefly = 'main'; }
  list.forEach((kind) => {
    const p = PROFILE[kind];
    if (!p) return;
    let s = kind === main ? 'main' : 'side';
    // heavy by chance only when the count is not given (a given count with heavy placement would be neither)
    if (s === 'main' && p.heavy && !tutorial && (heavy === true || (heavy == null && counts[kind] == null && u(kind, 2) < p.heavy.chance[tier - 1]))) s = 'heavy';
    style[kind] = s;
    want[kind] = counts[kind] ?? (tutorial && kind === main ? TUTORIAL.count : draw((s === 'heavy' ? p.heavy.main : p[s])[tier - 1], kind));
    // heavy is more than a normal level of the tier can have (generator.js keeps at least that many)
    if (s === 'heavy' && counts[kind] == null) want[kind] = Math.max(want[kind], p.main[tier - 1][1] + 1);
  });
  return { want, style };
}
const hashKind = (kind) => { let h = 7; for (let i = 0; i < kind.length; i++) h = Math.imul(h ^ kind.charCodeAt(i), 0x01000193) >>> 0; return h; };


/** Levels of a feature made bigger than their tier's (rows and bubbles): the fireflies, spread through a longer level. */
export const SIZE_FOR = { firefly: 1.3 };
