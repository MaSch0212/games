// What the server runs with Node for Escape: the daily challenges and the holiday levels. tools/build-daily.mjs bundles
// this file into server/internal/daily/escape.js; the server stores what it returns.
//
// A week runs Monday to Sunday and has a theme: one extra all its levels have, or plain blocks. The themes come round in a
// shuffled order, so none comes again within a few weeks. Like Crates', Monday to Thursday are Hard and Friday to Sunday
// Expert; within each the levels get harder from day to day.
//
// The holiday levels have the same holidays, counts, opening days and difficulties as Crates' (holidays.js there), with extras
// drawn as in Endless.
//
// The generator searches within a time budget, so a level depends on the machine as well as on its date: the server
// makes each one once and keeps it.
import { dayNumber, mondayOf, weekday } from '../../crates/core/dates.js';
import { HOLIDAY_DIFFICULTIES, holidayPlan } from '../../crates/core/holidays.js';
import { FEATURES } from './features.js';
import { makeLevel } from './level.js';

export { holidaysAround } from '../../crates/core/holidays.js';

/** The themes of the weeks: plain blocks or one extra. */
export const THEMES = ['plain', ...FEATURES];
/** The tier of each weekday, Monday first, and the score its level aims at (classify.js). */
export const DAY_TIERS = [3, 3, 3, 3, 4, 4, 4];
const DAY_AIMS = [10.9, 11.6, 12.3, 13.1, 14.9, 16.1, 17.4];
/** How long one level may search (ms), per tier. */
const BUDGET = [0, 20000, 40000, 60000, 90000];

// FNV-1a: a seed from a text
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

/** The theme of the week `date` is in: every round of weeks goes through all themes in an order of its own. */
export function weekTheme(date) {
  const week = Math.floor((dayNumber(mondayOf(date)) - dayNumber('2024-01-01')) / 7), n = THEMES.length;
  const round = Math.floor(week / n), order = THEMES.map((t, i) => ({ t, k: hash(`escape-round-${round}-${i}`) }));
  order.sort((a, b) => a.k - b.k);
  return order[((week % n) + n) % n].t;
}

/** The level without how the search went. @param {import('./types').Made} made */
const plainLevel = ({ exact, ...level }) => level;

/** The challenge of a date: { id, date, theme, ...the level } or null. opts.budgetMs overrides the search time. */
export function generateEscapeDaily(date, opts = {}) {
  const theme = weekTheme(date), day = weekday(date), tier = DAY_TIERS[day];
  const level = makeLevel({
    tier, features: theme === 'plain' ? [] : [theme], aim: DAY_AIMS[day], seed: hash('escape-daily-' + date),
    timeMs: opts.budgetMs ?? BUDGET[tier - 1], maxStates: 90000,
  });
  return level && { id: 'edaily-' + date, date, theme, ...plainLevel(level) };
}

/** A holiday level: { id, holiday, year, n, from, to, day, ...the level } or null. */
export function generateEscapeHoliday(holiday, year, n, opts = {}) {
  const plan = holidayPlan(holiday, year, n), tier = HOLIDAY_DIFFICULTIES.indexOf(plan.difficulty) + 2;
  const level = makeLevel({ tier, seed: plan.seed, timeMs: opts.budgetMs ?? BUDGET[tier - 1], maxStates: 90000 });
  return level && { id: 'e' + plan.id, holiday, year, n, from: plan.from, to: plan.to, day: plan.day, ...plainLevel(level) };
}
