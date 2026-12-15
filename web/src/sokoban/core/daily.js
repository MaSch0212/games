// Daily challenges: which level each day gets. The server generates them (it runs this file with Node, see
// server/internal/daily) and the app only downloads them, but everything here is plain JavaScript without a clock: the
// same date always gives the same level, in any engine and on any machine.
//
// A week runs Monday to Sunday and has a theme: the special tiles all its levels use, 0 to 3 of them. Monday to
// Thursday are Hard, Friday to Sunday Expert, and Sunday is the big room: the largest room size, with 5 boxes.
import { FEATURES, generateLevel } from './endless-gen.js';
import { makeRng } from './generator.js';
import { dayNumber, mondayOf, weekday } from './dates.js';

export { addDays, dateOf, dayNumber, mondayOf, weekday } from './dates.js';

// the features a theme draws from. exit is left out: the generator rarely finds Hard exit levels
export const THEME_FEATURES = FEATURES.filter((f) => f !== 'exit');
/** The theme of a week without special tiles. */
export const PLAIN = 'plain';
// how many features a theme has, drawn from this list: plain weeks now and then, mostly one or two
const COUNTS = [0, 1, 1, 1, 2, 2, 2, 3, 3];
const RECENT = 4; // a feature (or a plain week) does not come again within this many weeks
// features that never share a theme: a sticky target is never coloured, so in a level with coloured targets there are
// none to make sticky
const APART = [['color', 'sticky']];

/** The features of a theme, in FEATURES order: [] for a plain week. */
export const themeFeatures = (theme) => (theme === PLAIN ? [] : theme.split('+'));

// FNV-1a: a seed from a text
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

// the themes of the weeks from 2024 on, worked out once as far as asked, in order, and the week each feature was last
// played in (as far as worked out)
const themes = [];
const lastPlayed = new Map();

/**
 * The theme of the week date is in: 0 to 3 features joined by "+" (in FEATURES order), or "plain" for none. A feature
 * is drawn among those not played in the 4 weeks before, so a week never repeats the last ones, and the longer one has
 * waited, the likelier it is (by its wait to the fourth power): every feature comes back within about 5 months.
 */
export function weekTheme(date) {
  const week = Math.floor(dayNumber(mondayOf(date)) / 7);
  if (week < 0) throw new Error('daily challenges start in 2024: ' + date);
  const rng = makeRng(hash('daily-themes'));
  while (themes.length <= week) themes.push(null);
  for (let w = 0; w <= week; w++) {
    // four draws per week, in order, so a week's theme never depends on how far was asked before
    const r = [rng(), rng(), rng(), rng()];
    if (themes[w]) continue;
    const recent = themes.slice(Math.max(0, w - RECENT), w);
    const used = new Set(recent.flatMap(themeFeatures));
    let n = COUNTS[Math.floor(r[0] * COUNTS.length)];
    if (n === 0 && recent.includes(PLAIN)) n = 1;
    const free = THEME_FEATURES.filter((f) => !used.has(f));
    const wait = (f) => (w - (lastPlayed.get(f) ?? -RECENT - 1)) ** 4;
    const feats = [];
    for (let i = 0; i < n; i++) {
      let x = r[i + 1] * free.reduce((sum, f) => sum + wait(f), 0), k = 0;
      while (k < free.length - 1 && (x -= wait(free[k])) >= 0) k++;
      const [f] = free.splice(k, 1);
      feats.push(f);
      for (const pair of APART) if (pair.includes(f)) for (const g of pair) if (free.includes(g)) free.splice(free.indexOf(g), 1);
    }
    for (const f of feats) lastPlayed.set(f, w);
    feats.sort((a, b) => FEATURES.indexOf(a) - FEATURES.indexOf(b));
    themes[w] = feats.length ? feats.join('+') : PLAIN;
  }
  return themes[week];
}

/** What the level of a date has to be: { date, theme, difficulty, size, boxes (undefined: the size's number), seed }. */
export function dailyPlan(date) {
  if (dayNumber(date) == null) throw new Error('not a date: ' + date);
  const day = weekday(date);
  const theme = weekTheme(date);
  return {
    date,
    theme,
    difficulty: day < 4 ? 'hard' : 'expert',
    size: day === 6 ? 'xlarge' : 'medium',
    boxes: day === 6 ? 5 : undefined,
    seed: hash('daily-' + date),
  };
}

/**
 * Generates the level of a date: { date, theme, rows, par, score, tier, label, mech }. Without a time limit (a fixed
 * number of rooms per attempt instead), so the result does not depend on how fast the machine is. When no attempt hits
 * the difficulty exactly, the closest level found is taken; when the theme gives no level at all, its last feature is
 * dropped and so on, down to plain tiles.
 * quick: a medium room with the size's boxes and fewer rooms per attempt, for when the full search took too long (see
 * server/internal/daily).
 */
// attempts (of maxTries rooms each) per set of tiles before the last tile is dropped. Rare combinations need dozens; the
// search stops at the first level of the right difficulty, so common ones stay fast. A big room with three tiles can
// take over 10 minutes this way (about 7 seconds an attempt); the server generates days ahead, so nobody waits for it,
// and after 20 minutes it searches a medium room instead.
const ATTEMPTS = 100;

export function generateDaily(date, { quick = false } = {}) {
  const plan = dailyPlan(date);
  const target = plan.difficulty === 'hard' ? 3 : 4;
  const size = quick ? 'medium' : plan.size;
  const boxes = quick ? undefined : plan.boxes;
  const maxTries = quick ? 20 : 60;
  let best = null;
  const all = themeFeatures(plan.theme);
  for (let k = all.length; k >= 0; k--) {
    const feats = all.slice(0, k);
    for (let a = 0; a < ATTEMPTS && !best?.exact; a++) {
      const r = generateLevel({ size, boxes, difficulty: plan.difficulty, feats }, { seed: (plan.seed + a * 0x9e3779b9) >>> 0, maxTries, budgetMs: 1e12 });
      if (r && (!best || Math.abs(r.tier - target) < Math.abs(best.tier - target))) best = r;
    }
    if (best) break;
  }
  if (!best) return null;
  return { date, theme: plan.theme, rows: best.rows, par: best.par, score: best.score, tier: best.tier, label: best.label, mech: best.used };
}
