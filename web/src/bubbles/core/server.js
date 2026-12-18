// What the server runs with Node for Bubbles: the daily challenges and the holiday levels. tools/build-daily.mjs bundles
// this file into server/internal/daily/bubbles.js (Sokoban's into gen.js); the server stores what it returns.
//
// A week runs Monday to Sunday and has a theme: one special bubble all its levels use, or plain bubbles. The themes
// come round in a shuffled order, so no special comes again within a few weeks. The difficulty climbs through the week:
// Monday and Tuesday Medium, Wednesday and Thursday Hard, Friday and Saturday Expert, Sunday Master.
//
// The holiday levels have the same holidays, counts, opening days and difficulties as Sokoban's (holidays.js there),
// with special bubbles drawn as in Endless.
//
// The generator searches within a time budget (endless-gen.js), so a level depends on the machine as well as on its
// date: the server makes each one once and keeps it.
import { ENDLESS, generateLevel } from './endless-gen.js';
import { dayNumber, mondayOf, weekday } from '../../sokoban/core/dates.js';
import { HOLIDAY_DIFFICULTIES, holidayPlan } from '../../sokoban/core/holidays.js';

export { holidaysAround } from '../../sokoban/core/holidays.js';

/** The themes of the weeks: plain bubbles or one special bubble. */
export const THEMES = ['plain', ...ENDLESS.features];
/**
 * The themes before ice, glass, paint, keys and fireflies came (2026-12-18): the weeks before NEW_THEMES_FROM keep
 * their order, so a week already begun keeps its theme.
 */
const OLD_THEMES = ['plain', 'blast', 'breaker', 'wild', 'stone', 'cloud', 'turn', 'countdown', 'chameleon'];
export const NEW_THEMES_FROM = '2026-12-21';
/** The tier of each weekday, Monday first. */
export const DAY_TIERS = [2, 2, 3, 3, 4, 4, 5];
/** How long one level may search (ms): the full Endless pipeline, with time to find one that passes every check. */
const BUDGET = [0, 30000, 40000, 50000, 90000];

// FNV-1a: a seed from a text
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

/** The theme of the week `date` is in: every round of weeks goes through all themes in an order of its own. */
export function weekTheme(date) {
  const themes = mondayOf(date) >= NEW_THEMES_FROM ? THEMES : OLD_THEMES;
  const week = Math.floor((dayNumber(mondayOf(date)) - dayNumber('2024-01-01')) / 7);
  const round = Math.floor(week / themes.length), order = themes.map((t, i) => ({ t, k: hash(`bubbles-round-${round}-${i}`) }));
  order.sort((a, b) => a.k - b.k);
  return order[((week % themes.length) + themes.length) % themes.length].t;
}

const shape = (level) => {
  const { exact, tries, ...rest } = level; // how the search went: not part of the level
  return rest;
};

/** The challenge of a date: { id, date, theme, ...the level } or null. opts.budgetMs overrides the search time. */
export function generateBubblesDaily(date, opts = {}) {
  const theme = weekTheme(date), target = DAY_TIERS[weekday(date)];
  const level = generateLevel({ target, seed0: hash('bubbles-daily-' + date), choice: theme === 'plain' ? [] : [theme], budgetMs: opts.budgetMs ?? BUDGET[target - 1] });
  return level && { id: 'bdaily-' + date, date, theme, ...shape(level) };
}

/** A holiday level: { id, holiday, year, n, from, to, day, ...the level } or null. */
export function generateBubblesHoliday(holiday, year, n, opts = {}) {
  const plan = holidayPlan(holiday, year, n), target = HOLIDAY_DIFFICULTIES.indexOf(plan.difficulty) + 2;
  const level = generateLevel({ target, seed0: plan.seed, budgetMs: opts.budgetMs ?? BUDGET[target - 1] });
  return level && { id: 'b' + plan.id, holiday, year, n, from: plan.from, to: plan.to, day: plan.day, ...shape(level) };
}
