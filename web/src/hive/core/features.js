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
