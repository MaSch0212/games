// What the server runs with Node for Hive: the daily challenges and the holiday levels. tools/build-daily.mjs bundles
// this file into server/internal/daily/hive.js; the server stores what it returns.
//
// A week runs Monday to Sunday and has a theme, the clue of the week: counts only or one feature besides them, never
// the theme of one of the four weeks before. The difficulty climbs through the week and the board grows with it:
// Monday and Tuesday Medium, Wednesday and Thursday Hard, Friday and Saturday Expert, Sunday Master on the biggest
// board (33 × 17).
//
// The holiday levels have the same holidays, counts, opening days and difficulties as Sokoban's (holidays.js there),
// with the features of a theme drawn per level.
//
// The generator stops at a time budget, so a level may depend on the machine as well as on its date: the server makes
// each one once and keeps it.
import { addDays, dayNumber, mondayOf, weekday } from '../../sokoban/core/dates.js';
import { HOLIDAY_DIFFICULTIES, holidayPlan } from '../../sokoban/core/holidays.js';
import { generate } from './generator.js';
import { parSeconds } from './par.js';
import { parse } from './rules.js';

export { holidaysAround } from '../../sokoban/core/holidays.js';

/**
 * The themes of the weeks, the clue of the week: counts only ('plain') or one feature (features.js) besides them, with
 * line clues where that feature is one of theirs.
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
];
/** The first week with patches among the themes: the weeks before keep the themes drawn without them. */
export const PATCH_FROM = '2027-01-04';
const themesOn = (date) => (date < PATCH_FROM ? THEMES.filter((t) => t.id !== 'patch') : THEMES);
/** How many weeks before a theme may come again. */
export const THEME_GAP = 4;
/** The tier of each weekday, Monday first. */
export const DAY_TIERS = [2, 2, 3, 3, 4, 4, 5];
/** The board of each weekday (w × h positions), Monday first: Sunday's is the biggest there is. */
export const DAY_SIZES = [[12, 8], [14, 9], [16, 10], [18, 10], [20, 11], [22, 12], [33, 17]];
/** Boards a holiday level of a tier may have. */
const HOLIDAY_SIZES = { 2: [[12, 8], [14, 9]], 3: [[16, 10], [18, 10]], 4: [[20, 11], [22, 12]], 5: [[26, 14], [33, 17]] };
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
/** The theme of the week `date` is in: drawn among those not used in the THEME_GAP weeks before. */
export function weekTheme(date) {
  const week = Math.floor((dayNumber(mondayOf(date)) - dayNumber(EPOCH)) / 7);
  const before = themesOn('0000-00-00');
  if (week < 0) return before[hash('hive-week-' + week) % before.length];
  while (themeOrder.length <= week) {
    const i = themeOrder.length, recent = themeOrder.slice(-THEME_GAP);
    const monday = addDays(EPOCH, 7 * i);
    const free = themesOn(monday).filter((t) => !recent.includes(t));
    themeOrder.push(free[hash('hive-week-' + i) % free.length]);
  }
  return themeOrder[week];
}

/**
 * A level of `tier` on a w × h board with `features`: seeds tried in turn within the budget until one hits the tier
 * (the closest kept otherwise), with its par time. Null when none was found.
 */
export function makeLevel({ w, h, tier, features, seed, budgetMs }) {
  const t0 = Date.now();
  let best = null;
  for (let k = 0; k < 8; k++) {
    const left = budgetMs - (Date.now() - t0);
    if (k > 0 && left < budgetMs / 8) break;
    const g = generate({ w, h, tier, features, seed: (seed + k * 104729) >>> 0, timeMs: Math.max(1, left) });
    if (!g) continue;
    const off = Math.abs(g.level.tier - tier);
    if (!best || off < best.off) best = { level: g.level, off };
    if (off === 0) break;
  }
  if (!best) return null;
  return { ...best.level, par: parSeconds(parse(best.level)) };
}

/** The challenge of a date: { id, date, theme, features, w, h, rows, marks, lines, tier, stars, par } or null. */
export function generateHiveDaily(date, opts = {}) {
  const theme = weekTheme(date), day = weekday(date), tier = DAY_TIERS[day], [w, h] = DAY_SIZES[day];
  const level = makeLevel({ w, h, tier, features: theme.features, seed: hash('hive-daily-' + date), budgetMs: opts.budgetMs ?? BUDGET[tier - 1] });
  return level && { id: 'hdaily-' + date, date, theme: theme.id, features: theme.features, ...level };
}

/** A holiday level: { id, holiday, year, n, from, to, day, features, ...the level } or null. */
export function generateHiveHoliday(holiday, year, n, opts = {}) {
  const plan = holidayPlan(holiday, year, n), tier = HOLIDAY_DIFFICULTIES.indexOf(plan.difficulty) + 2;
  const themes = themesOn(plan.from);
  const theme = themes[hash('hive-' + plan.id) % themes.length];
  const sizes = HOLIDAY_SIZES[tier], [w, h] = sizes[plan.seed % sizes.length];
  const level = makeLevel({ w, h, tier, features: theme.features, seed: plan.seed, budgetMs: opts.budgetMs ?? BUDGET[tier - 1] });
  return level && { id: 'h' + plan.id, holiday, year, n, from: plan.from, to: plan.to, day: plan.day, features: theme.features, ...level };
}
