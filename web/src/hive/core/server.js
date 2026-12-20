// What the server runs with Node for Hive: the daily challenges and the holiday levels. tools/build-daily.mjs bundles
// this file into server/internal/daily/hive.js; the server stores what it returns.
//
// A week runs Monday to Sunday and has a theme, the clue of the week: counts only or one feature besides them, never
// the theme of one of the four weeks before. Like Sokoban's, Monday to Thursday are Hard and Friday to Sunday Expert;
// the board grows through the week. No daily level's par runs over PAR_MAX (10 minutes), no holiday level's over
// HOLIDAY_PAR_MAX (20 minutes: a holiday level stays open for days): a longer one is made again on a smaller board.
//
// From TILING_FROM about one week in five is played on octagons or blocks instead: all clues, one or two of them left
// out per day (TILING_DROP).
//
// The holiday levels have the same holidays, counts, opening days and difficulties as Sokoban's (holidays.js there),
// with the features of a theme drawn per level; from TILING_FROM one in ten on octagons and one in ten on blocks.
//
// The generator stops at a time budget, so a level may depend on the machine as well as on its date: the server makes
// each one once and keeps it.
import { addDays, dayNumber, mondayOf, weekday } from '../../sokoban/core/dates.js';
import { HOLIDAY_DIFFICULTIES, holidayPlan } from '../../sokoban/core/holidays.js';
import { generate } from './generator.js';
import { parSeconds } from './par.js';
import { parse } from './rules.js';
import { sizeFor } from './sizes.js';

export { holidaysAround } from '../../sokoban/core/holidays.js';

const ALL = ['count', 'radius', 'line', 'together', 'apart', 'hidden', 'lineRun', 'hole', 'patch'];
/**
 * The themes of the weeks, the clue of the week: counts only ('plain') or one feature (features.js) besides them, with
 * line clues where that feature is one of theirs; or the cells of the week (`tiling`), with every clue.
 */
export const THEMES = [
  { id: 'plain', features: ['count'] },
  { id: 'radius', features: ['count', 'radius'] },
  { id: 'line', features: ['count', 'line'] },
  { id: 'together', features: ['count', 'together'] },
  { id: 'apart', features: ['count', 'apart'] },
  { id: 'hidden', features: ['count', 'hidden'] },
  { id: 'lineRun', features: ['count', 'line', 'lineRun'] },
  { id: 'hole', features: ['count', 'line', 'hole'] },
  { id: 'patch', features: ['count', 'patch'] },
  { id: 'octagons', tiling: 'oct', features: ALL },
  { id: 'blocks', tiling: 'blocks', features: ALL },
];
/** The first week that may be played on octagons or blocks (a Monday): the weeks before keep their themes. */
export const TILING_FROM = '2027-01-18';
/** The clues a tiling week leaves out on each weekday, Monday first (Sunday has them all). */
export const TILING_DROP = [['patch', 'hole'], ['lineRun'], ['radius'], ['hidden'], ['together'], ['apart'], []];
const CLUE_THEMES = THEMES.filter((t) => !t.tiling), TILING_THEMES = THEMES.filter((t) => t.tiling);
/** The first week with patches among the themes: the weeks before keep the themes drawn without them. */
export const PATCH_FROM = '2027-01-04';
const themesOn = (date) => (date < PATCH_FROM ? CLUE_THEMES.filter((t) => t.id !== 'patch') : CLUE_THEMES);
/** How many weeks before a theme may come again. */
export const THEME_GAP = 4;
/** The tier of each weekday, Monday first. */
export const DAY_TIERS = [3, 3, 3, 3, 4, 4, 4];
/** The board of each weekday (w × h positions), Monday first (smaller when its par would run over PAR_MAX). */
export const DAY_SIZES = [[14, 9], [16, 10], [16, 10], [18, 10], [20, 11], [22, 12], [26, 14]];
/** Boards a holiday level of a tier may have. */
const HOLIDAY_SIZES = { 2: [[12, 8], [14, 9]], 3: [[16, 10], [18, 10]], 4: [[20, 11], [22, 12]], 5: [[26, 14], [33, 17]] };
/** The longest par a daily level may have (s): a level of the day should not feel like a chore. */
export const PAR_MAX = 600;
/** The longest par a holiday level may have (s). */
export const HOLIDAY_PAR_MAX = 1200;
/** Each smaller board tried when a level's par runs over PAR_MAX: this share of the width and height, at most SHRINKS times. */
const SHRINK = 0.85, SHRINKS = 4;
/** How long one level may search (ms), all seeds together, per tier. */
const BUDGET = [0, 20000, 30000, 60000, 120000];
/** The first week of the themes' sequence. */
const EPOCH = '2024-01-01';

// FNV-1a: a seed from a text
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

const themeOrder = [];
/**
 * The theme of the week `date` is in: drawn among those not used in the THEME_GAP weeks before. From TILING_FROM a week
 * in five (by its own hash) draws among the tiling themes instead, while one of them is free.
 */
export function weekTheme(date) {
  const week = Math.floor((dayNumber(mondayOf(date)) - dayNumber(EPOCH)) / 7);
  const before = themesOn('0000-00-00');
  if (week < 0) return before[hash('hive-week-' + week) % before.length];
  while (themeOrder.length <= week) {
    const i = themeOrder.length, recent = themeOrder.slice(-THEME_GAP);
    const monday = addDays(EPOCH, 7 * i);
    const tiles = monday >= TILING_FROM && hash('hive-tiling-' + i) % 5 === 0 ? TILING_THEMES.filter((t) => !recent.includes(t)) : [];
    const free = tiles.length ? tiles : themesOn(monday).filter((t) => !recent.includes(t));
    themeOrder.push(free[hash('hive-week-' + i) % free.length]);
  }
  return themeOrder[week];
}

/**
 * A level of `tier` on a w × h board with `features`: seeds tried in turn within the budget until one hits the tier
 * (the closest kept otherwise), with its par time. Null when none was found.
 */
export function makeLevel({ w, h, tier, features, seed, budgetMs, tiling = 'hex' }) {
  const t0 = Date.now();
  let best = null;
  for (let k = 0; k < 8; k++) {
    const left = budgetMs - (Date.now() - t0);
    if (k > 0 && left < budgetMs / 8) break;
    const g = generate({ w, h, tier, features, seed: (seed + k * 104729) >>> 0, timeMs: Math.max(1, left), tiling });
    if (!g) continue;
    const off = Math.abs(g.level.tier - tier);
    if (!best || off < best.off) best = { level: g.level, off };
    if (off === 0) break;
  }
  if (!best) return null;
  return { ...best.level, par: parSeconds(parse(best.level)) };
}

/**
 * A level as makeLevel makes it on the board standing in for the hexagon board hw × hh; when its par runs over maxPar,
 * again on smaller boards (the shortest kept when none fits).
 */
export function fittedLevel({ hw, hh, tiling = 'hex', maxPar = PAR_MAX, ...rest }) {
  let best = null;
  for (let k = 0; k <= SHRINKS; k++) {
    const f = SHRINK ** k, { w, h } = sizeFor(tiling, Math.max(7, Math.round(hw * f)), Math.max(5, Math.round(hh * f)));
    const level = makeLevel({ ...rest, w, h, tiling });
    // its tier first, then the shorter par
    const rank = (l) => Math.abs(l.tier - rest.tier) * 1e6 + l.par;
    if (level && (!best || rank(level) < rank(best))) best = level;
    if (best && best.tier === rest.tier && best.par <= maxPar) break;
  }
  return best;
}

/**
 * The challenge of a date: { id, date, theme, features, w, h, rows, marks, lines, tier, stars, par } (and `tiling`,
 * `blocks` in a tiling week, its board the one standing in for the weekday's) or null.
 */
export function generateHiveDaily(date, opts = {}) {
  const theme = weekTheme(date), day = weekday(date), tier = DAY_TIERS[day];
  const features = theme.tiling ? theme.features.filter((f) => !TILING_DROP[day].includes(f)) : theme.features;
  const [hw, hh] = DAY_SIZES[day];
  const level = fittedLevel({ hw, hh, tier, features, seed: hash('hive-daily-' + date), budgetMs: opts.budgetMs ?? BUDGET[tier - 1], tiling: theme.tiling });
  return level && { id: 'hdaily-' + date, date, theme: theme.id, features, ...level };
}

/** The tiling of a holiday level: null (hexagons) before TILING_FROM and for eight in ten after it. */
export function holidayTiling(plan) {
  if (plan.from < TILING_FROM) return null;
  return ['oct', 'blocks'][hash('hive-tiling-' + plan.id) % 10] ?? null;
}

/** A holiday level: { id, holiday, year, n, from, to, day, features, ...the level } or null. */
export function generateHiveHoliday(holiday, year, n, opts = {}) {
  const plan = holidayPlan(holiday, year, n), tier = HOLIDAY_DIFFICULTIES.indexOf(plan.difficulty) + 2;
  const themes = themesOn(plan.from);
  const theme = themes[hash('hive-' + plan.id) % themes.length];
  const sizes = HOLIDAY_SIZES[tier], tiling = holidayTiling(plan) ?? 'hex';
  const [hw, hh] = sizes[plan.seed % sizes.length];
  const level = fittedLevel({ hw, hh, tier, features: theme.features, seed: plan.seed, budgetMs: opts.budgetMs ?? BUDGET[tier - 1], tiling, maxPar: HOLIDAY_PAR_MAX });
  return level && { id: 'h' + plan.id, holiday, year, n, from: plan.from, to: plan.to, day: plan.day, features: theme.features, ...level };
}
