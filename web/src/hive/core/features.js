// What a Hive level can use. Every level has counts on its empty cells; the rest are asked for per level.
export const FEATURES = [
  'count', // a count on every empty cell
  'together', // {n} on empty cells: the honey around lies in one run
  'apart', // -n- on empty cells: it does not
  'hidden', // ? on empty cells
  'radius', // honey cells counting the honey within two steps
  'line', // line clues from the comb's edge
  'lineRun', // {n} and -n- on line clues
  'hole', // line clues at holes inside the comb
  'patch', // patches: a bordered group of cells with the honey among them
];

/** The clues a mix may leave out: all but counts and line clues (lineRun and hole need them, so lines stay). */
const SPARABLE = ['radius', 'together', 'apart', 'hidden', 'lineRun', 'hole', 'patch'];

/**
 * The clues of a level that should have nearly all of them (daily, holiday and finale levels), drawn from `key`: every
 * clue in half of them, one left out in 35 %, two in 15 %. Same key, same mix.
 */
export function clueMix(key) {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  const r = h % 20, n = r < 10 ? 0 : r < 17 ? 1 : 2;
  const out = new Set();
  for (let k = 0; out.size < n; k++) out.add(SPARABLE[(Math.floor(h / 20) + k * 3) % SPARABLE.length]);
  return FEATURES.filter((f) => !out.has(f));
}

/**
 * The kinds of clue beyond counts, as a player meets them: the two run marks are one kind, line runs and hole clues
 * come with line clues.
 */
const KINDS = [['line'], ['together', 'apart'], ['radius'], ['hidden'], ['patch'], ['lineRun'], ['hole']];
/** The kinds an Easy level may have: those read at a glance (a radius count spans 18 cells, a patch has its own rule). */
const EASY_KINDS = [['line'], ['together', 'apart']];
/** The most kinds beyond counts a level of a tier has when its clues are drawn (index: tier; Hard and up: all). */
export const KINDS_MAX = [0, 1, 3];

/**
 * The clues of `features` a drawn level of `tier` keeps: an Easy level counts and one simple kind, a Medium level at
 * most three kinds; from Hard on all of them. Which ones stay is drawn with `random` (line runs and hole clues only
 * with room for line clues too). The owner found an Easy with radius counts or with lines and patches a Medium, and a
 * Medium with every clue a Hard (docs/hive-generator.md). Not for a level whose clues were chosen: a player's own pick
 * in Endless and a campaign lesson stay as asked.
 */
export function featuresFor(tier, features, random = Math.random) {
  const max = KINDS_MAX[tier];
  if (max === undefined) return features;
  const has = (k) => k.some((f) => features.includes(f));
  const pool = (tier <= 1 ? EASY_KINDS : KINDS).filter(has);
  // (Fisher-Yates, so the same `random` gives the same clues)
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const keep = new Set();
  let kinds = 0;
  for (const k of pool) {
    const withLine = (k[0] === 'lineRun' || k[0] === 'hole') && !keep.has('line');
    if (k[0] === 'line' && keep.has('line')) continue;
    if (kinds + (withLine ? 2 : 1) > max) continue;
    if (withLine) { keep.add('line'); kinds++; }
    for (const f of k) if (features.includes(f)) keep.add(f);
    kinds++;
  }
  return FEATURES.filter((f) => f === 'count' || keep.has(f));
}
