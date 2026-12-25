// What the server runs with Node for Jewels: the daily challenges and the holiday levels. tools/build-daily.mjs bundles
// this file into server/internal/daily/jewels.js; the server stores what it returns.
//
// A week runs Monday to Sunday and has a theme, one feature all its levels use; it gets harder towards Sunday. The
// holidays, their counts, opening days and difficulties are Crates' (holidays.js there).
import { dayNumber, mondayOf, weekday } from '../../crates/core/dates.js';
import { HOLIDAY_DIFFICULTIES, holidayPlan } from '../../crates/core/holidays.js';
import { FEATURES } from './generator.js';
import { hash, make } from './make.js';

export { holidaysAround } from '../../crates/core/holidays.js';

export const THEMES = ['plain', ...FEATURES];
/** The tier of each weekday, Monday first. */
export const DAY_TIERS = [1, 2, 2, 3, 3, 4, 5];

/** The theme of the week `date` is in: every round of weeks goes through all themes in an order of its own. */
export function weekTheme(date) {
  const week = Math.floor((dayNumber(mondayOf(date)) - dayNumber('2024-01-01')) / 7), n = THEMES.length;
  const round = Math.floor(week / n);
  const order = THEMES.map((t, i) => ({ t, k: hash(`jewels-round-${round}-${i}`) })).sort((a, b) => a.k - b.k);
  return order[((week % n) + n) % n].t;
}

/** The challenge of a date: { id, date, theme, ...the level } or null. */
export function generateJewelsDaily(date) {
  const theme = weekTheme(date), level = make({ tier: DAY_TIERS[weekday(date)], features: theme === 'plain' ? [] : [theme], seed: hash('jewels-daily-' + date) });
  return level && { id: 'jdaily-' + date, date, theme, ...level };
}

/** A holiday level: { id, holiday, year, n, from, to, day, ...the level } or null. */
export function generateJewelsHoliday(holiday, year, n) {
  const plan = holidayPlan(holiday, year, n), seed = hash(`jewels-${plan.id}`), kinds = FEATURES.filter((f) => f !== 'puzzle');
  const a = kinds[seed % kinds.length], b = kinds[(seed >>> 8) % kinds.length];
  // two features may not go together at this difficulty: then one of them alone
  let level = null;
  for (const features of [[...new Set([a, b])], [a], [b], []]) level ??= make({ tier: HOLIDAY_DIFFICULTIES.indexOf(plan.difficulty) + 2, features, seed });
  return level && { id: 'j' + plan.id, holiday, year, n, from: plan.from, to: plan.to, day: plan.day, ...level };
}
