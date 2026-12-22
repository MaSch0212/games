// What the server runs with Node for Hive: the daily challenges and the holiday levels. tools/build-daily.mjs bundles
// this file into server/internal/daily/hive.js; the server stores what it returns.
//
// A week runs Monday to Sunday and has a theme, the cells of the week: hexagons, and from TILING_FROM about one week in
// five octagons or blocks (never the same as in one of the four weeks before). Every level has nearly every clue, a mix
// drawn per level (features.js clueMix: all of them in half the levels, one or two left out in the rest). Like Crates', Monday to Thursday are Hard and Friday to Sunday Expert;
// the board grows through the week. No daily level's par runs over PAR_MAX (10 minutes), no holiday level's over
// HOLIDAY_PAR_MAX (20 minutes: a holiday level stays open for days): a longer one is made again on a smaller board.
//
// The holiday levels have the same holidays, counts, opening days and difficulties as Crates' (holidays.js there),
// with the clue mix drawn per level (a Medium one three kinds of clue at most); from TILING_FROM one in ten on octagons and one in ten on blocks.
//
// The generator stops at a time budget, so a level may depend on the machine as well as on its date: the server makes
// each one once and keeps it.
import { addDays, dayNumber, mondayOf, weekday } from '../../crates/core/dates.js';
import { HOLIDAY_DIFFICULTIES, holidayPlan } from '../../crates/core/holidays.js';
import { clueMix, featuresFor } from './features.js';
import { makeRng } from './random.js';
import { generate } from './generator.js';
import { parSeconds } from './par.js';
import { parse } from './rules.js';
import { sizeFor } from './sizes.js';

export { holidaysAround } from '../../crates/core/holidays.js';
// (the server rates the daily and holiday levels of an older make anew when it moves them to Legacy)
export { rerated } from './legacy.js';

/** The themes of the weeks: the cells of the week. */
export const THEMES = [
  { id: 'hexagons', tiling: 'hex' },
  { id: 'octagons', tiling: 'oct' },
  { id: 'blocks', tiling: 'blocks' },
];
/** The first week that may be played on octagons or blocks (a Monday): the weeks before are hexagons. */
export const TILING_FROM = '2027-01-18';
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
 * The theme of the week `date` is in: hexagons, or from TILING_FROM in a week in five (by its own hash) octagons or
 * blocks, one not used in the THEME_GAP weeks before.
 */
export function weekTheme(date) {
  const week = Math.floor((dayNumber(mondayOf(date)) - dayNumber(EPOCH)) / 7);
  if (week < 0) return THEMES[0];
  while (themeOrder.length <= week) {
    const i = themeOrder.length, recent = themeOrder.slice(-THEME_GAP);
    const tiles = addDays(EPOCH, 7 * i) >= TILING_FROM && hash('hive-tiling-' + i) % 5 === 0 ? THEMES.slice(1).filter((t) => !recent.includes(t)) : [];
    themeOrder.push(tiles.length ? tiles[hash('hive-week-' + i) % tiles.length] : THEMES[0]);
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
 * The make of the server's levels: raised when the generator changed so much that the levels already made are to be
 * made anew (2: the ladder of graded steps, 2026-12-22). It is in every id ("h2daily-…", "h2holiday-…"; the first make
 * had "hdaily-…", "hholiday-…"), so a result on a level of an older make does not count for the level that took its
 * place. The server (server/internal/daily/hive.go, hiveMake) has the same number: it makes every level of an older
 * make anew and takes the old one out of play, keeping it and its results.
 */
export const MAKE = 2;
const ID = 'h' + (MAKE > 1 ? MAKE : '');

/**
 * The challenge of a date: { id, date, theme, features, w, h, rows, marks, lines, tier, stars, par } (and `tiling`,
 * `blocks` in a tiling week, its board the one standing in for the weekday's) or null.
 */
export function generateHiveDaily(date, opts = {}) {
  const theme = weekTheme(date), day = weekday(date), tier = DAY_TIERS[day];
  const features = clueMix('hive-daily-' + date);
  const [hw, hh] = DAY_SIZES[day];
  const level = fittedLevel({ hw, hh, tier, features, seed: hash('hive-daily-' + date), budgetMs: opts.budgetMs ?? BUDGET[tier - 1], tiling: theme.tiling });
  return level && { id: ID + 'daily-' + date, date, theme: theme.id, features, ...level };
}

/** The tiling of a holiday level: null (hexagons) before TILING_FROM and for eight in ten after it. */
export function holidayTiling(plan) {
  if (plan.from < TILING_FROM) return null;
  return ['oct', 'blocks'][hash('hive-tiling-' + plan.id) % 10] ?? null;
}

/** A holiday level: { id, holiday, year, n, from, to, day, features, ...the level } or null. */
export function generateHiveHoliday(holiday, year, n, opts = {}) {
  const plan = holidayPlan(holiday, year, n), tier = HOLIDAY_DIFFICULTIES.indexOf(plan.difficulty) + 2;
  // (a Medium holiday level has three kinds of clue beyond counts at most, features.js featuresFor)
  const features = featuresFor(tier, clueMix('hive-' + plan.id), makeRng(hash('hive-mix-' + plan.id)));
  const sizes = HOLIDAY_SIZES[tier], tiling = holidayTiling(plan) ?? 'hex';
  const [hw, hh] = sizes[plan.seed % sizes.length];
  const level = fittedLevel({ hw, hh, tier, features, seed: plan.seed, budgetMs: opts.budgetMs ?? BUDGET[tier - 1], tiling, maxPar: HOLIDAY_PAR_MAX });
  return level && { id: ID + plan.id, holiday, year, n, from: plan.from, to: plan.to, day: plan.day, features, ...level };
}
