// Holiday levels: a few Master levels for each holiday, the same for everyone. The server generates them a month before
// the holiday starts (it runs this file in goja, see server/internal/daily/holiday.go) and serves them from the
// holiday's first day on; they stay playable afterwards. The app's decorations take their calendar from here too
// (web/src/shared/holiday.ts), so both agree on when a holiday is.
//
// Plain JavaScript without a clock, like daily.js: the same holiday and year always give the same levels. There is no
// time limit either. Each level searches until it has found a few Master levels (or tried enough rooms) and keeps the
// hardest of them, which takes minutes in Node and can take an hour or more on the server.
import { generateLevel } from './endless-gen.js';
import { makeRng } from './generator.js';
import { addDays, dayNumber } from './dates.js';

/** The holidays, in the order of the year. */
export const HOLIDAYS = ['carnival', 'valentine', 'aprilfools', 'easter', 'halloween', 'christmas', 'newyear'];

/** How many levels each holiday gets, and how many days before its first day they are generated. */
export const PER_HOLIDAY = 3;
export const AHEAD_DAYS = 30;

/** The special tile of a holiday's first levels (the last one may use any tiles). */
export const HOLIDAY_TILE = {
  christmas: 'ice', // snow and ice
  newyear: 'laser', // a light show
  easter: 'paint', // painted eggs
  carnival: 'color', // costumes
  valentine: 'btele', // two places that belong together
  halloween: 'crumble', // a floor that gives way
  aprilfools: 'pull', // everything the other way round
};

const pad = (n) => String(n).padStart(2, '0');

/** Easter Sunday of a year (Gregorian calendar, the anonymous algorithm), 'YYYY-MM-DD'. */
export function easterSunday(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** The first and last day of a holiday in `year`, both included, 'YYYY-MM-DD'. New Year runs into `year` + 1. */
export function holidayDays(id, year) {
  const easter = easterSunday(year), off = (n) => addDays(easter, n);
  switch (id) {
    case 'christmas': return [`${year}-12-01`, `${year}-12-26`]; // Advent and the Christmas days
    case 'newyear': return [`${year}-12-31`, `${year + 1}-01-01`];
    case 'easter': return [off(-7), off(1)]; // Palm Sunday to Easter Monday
    case 'carnival': return [off(-52), off(-47)]; // Weiberfastnacht to Shrove Tuesday
    case 'valentine': return [`${year}-02-14`, `${year}-02-14`];
    case 'halloween': return [`${year}-10-29`, `${year}-10-31`];
    case 'aprilfools': return [`${year}-04-01`, `${year}-04-01`];
  }
  throw new Error('no such holiday: ' + id);
}

/**
 * The holidays from a year before date to a year after it, sorted by first day, each { holiday, year, from, to,
 * generate, levels }: generate is the day to start generating its levels, levels how many it gets. The server picks
 * the ones to generate from these.
 */
export function holidaysAround(date) {
  if (dayNumber(date) == null) throw new Error('not a date: ' + date);
  const y = +date.slice(0, 4), out = [];
  for (let year = y - 1; year <= y + 1; year++) {
    for (const holiday of HOLIDAYS) {
      const [from, to] = holidayDays(holiday, year);
      out.push({ holiday, year, from, to, generate: addDays(from, -AHEAD_DAYS), levels: PER_HOLIDAY });
    }
  }
  return out.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

// FNV-1a: a seed from a text
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

/** The level id of a holiday's nth level (1-based). */
export const holidayId = (holiday, year, n) => `holiday-${holiday}-${year}-${n}`;

/** What a holiday level has to be: { id, holiday, year, n, from, to, theme, seed }. */
export function holidayPlan(holiday, year, n) {
  const [from, to] = holidayDays(holiday, year);
  if (!Number.isInteger(n) || n < 1 || n > PER_HOLIDAY) throw new Error('no such level: ' + n);
  return { id: holidayId(holiday, year, n), holiday, year, n, from, to, theme: n < PER_HOLIDAY ? HOLIDAY_TILE[holiday] : 'mixed', seed: hash(holidayId(holiday, year, n)) };
}

// How long one level searches: attempts of ROOMS rooms each, until FOUND Master levels are in hand
const ATTEMPTS = 16, ROOMS = 150, FOUND = 3;

/**
 * Generates a holiday level: { id, holiday, year, n, from, to, theme, rows, par, score, tier, label, mech }, or null.
 * It looks for Master levels in large rooms with the holiday's tile and keeps the hardest one found (the highest
 * score); when the tile gives none, any tiles are allowed; when no attempt reaches Master at all, the hardest level
 * found is taken.
 */
export function generateHoliday(holiday, year, n) {
  const plan = holidayPlan(holiday, year, n);
  const rng = makeRng(plan.seed);
  const harder = (a, b) => !b || a.tier > b.tier || (a.tier === b.tier && (a.score > b.score || (a.score === b.score && a.par > b.par)));
  let best = null;
  for (const feats of plan.theme === 'mixed' ? [[]] : [[plan.theme], []]) {
    let found = 0;
    for (let a = 0; a < ATTEMPTS && found < FOUND; a++) {
      const seed = (rng() * 2 ** 32) >>> 0;
      const r = generateLevel({ size: 'large', difficulty: 'master', feats }, { seed, target: 5, maxTries: ROOMS, budgetMs: 1e12 });
      if (!r) continue;
      if (r.exact) found++;
      if (harder(r, best)) best = r;
    }
    if (best?.tier === 5) break;
  }
  if (!best) return null;
  const { id, from, to, theme } = plan;
  return { id, holiday, year, n, from, to, theme, rows: best.rows, par: best.par, score: best.score, tier: best.tier, label: best.label, mech: best.used };
}
