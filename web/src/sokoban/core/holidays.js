// Holiday levels: 24 for each big holiday, 4 on the one-day holidays, a quarter each Medium, Hard, Expert and Master
// (so everyone can solve at least half of them), the same for everyone. The server generates them a month before the
// holiday starts (it runs this file with Node, see server/internal/daily/holiday.go) and serves each from its day on:
// at Christmas they are an Advent calendar, level n from n December; at the other holidays all of them from the first
// day. They stay playable afterwards. The app's decorations take their calendar from here too
// (web/src/shared/holiday.ts), so both agree on when a holiday is.
//
// Plain JavaScript without a clock, like daily.js: the same holiday and year always give the same levels. There is no
// time limit either: a level searches until it has found its difficulty (a Master level: a few of them, keeping the
// hardest) or tried enough rooms.
import { generateLevel } from './endless-gen.js';
import { makeRng } from './generator.js';
import { addDays, dayNumber } from './dates.js';

/** The holidays, in the order of the year. */
export const HOLIDAYS = ['carnival', 'valentine', 'aprilfools', 'easter', 'halloween', 'christmas', 'newyear'];

/** How many levels each holiday gets (Valentine's Day and April Fools' Day are one day only: one of each difficulty). */
export const HOLIDAY_LEVELS = { christmas: 24, newyear: 24, easter: 24, carnival: 24, halloween: 24, valentine: 4, aprilfools: 4 };

/**
 * The difficulties of a holiday's levels, a quarter each, in this order: level n of a holiday with count levels is
 * HOLIDAY_DIFFICULTIES[floor((n - 1) * 4 / count)]. The Advent calendar builds up to Christmas this way.
 */
export const HOLIDAY_DIFFICULTIES = ['medium', 'hard', 'expert', 'master'];
// the room size per difficulty: the harder ones need the room
const SIZE = { medium: 'medium', hard: 'medium', expert: 'large', master: 'large' };

/** How many days before a holiday's first day its levels are generated. */
export const AHEAD_DAYS = 30;

/**
 * The tiles of a holiday's levels, in turn: level n uses THEMES[(n - 1) % length] ('mixed': any tiles). The first is
 * the holiday's own, so it comes up most. Only tiles that reach Master in large rooms often enough are used.
 */
export const HOLIDAY_THEMES = {
  christmas: ['ice', 'color', 'mixed', 'hole', 'ice', 'belt'], // snow and ice, presents, the toy factory
  newyear: ['laser', 'deflect', 'mixed', 'arrow', 'laser', 'btele'], // a light show
  easter: ['paint', 'fence', 'mixed', 'hole', 'paint', 'color'], // painted eggs in the garden
  carnival: ['color', 'arrow', 'mixed', 'paint', 'color', 'belt'], // costumes and the parade
  valentine: ['btele', 'color', 'mixed', 'pull', 'btele', 'deflect'], // two places that belong together
  halloween: ['crumble', 'hole', 'mixed', 'btele', 'crumble', 'ice'], // a floor that gives way
  aprilfools: ['pull', 'arrow', 'mixed', 'deflect', 'pull', 'belt'], // everything the other way round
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

/**
 * The first and last day of a holiday in `year`, both included, 'YYYY-MM-DD'. New Year runs into `year` + 1. The big
 * holidays last at least 14 days, so there is time for their levels; Valentine's Day and April Fools' Day are one day.
 */
export function holidayDays(id, year) {
  const easter = easterSunday(year), off = (n) => addDays(easter, n);
  switch (id) {
    case 'christmas': return [`${year}-12-01`, `${year}-12-26`]; // Advent and the Christmas days
    case 'newyear': return [`${year}-12-27`, `${year + 1}-01-09`]; // between the years and into the new one
    case 'easter': return [off(-7), off(7)]; // Palm Sunday to the Sunday after Easter
    case 'carnival': return [off(-60), off(-47)]; // a week before Weiberfastnacht to Shrove Tuesday
    case 'valentine': return [`${year}-02-14`, `${year}-02-14`];
    case 'halloween': return [`${year}-10-20`, `${year}-11-02`]; // to All Souls' Day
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
      out.push({ holiday, year, from, to, generate: addDays(from, -AHEAD_DAYS), levels: HOLIDAY_LEVELS[holiday] });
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

/** The day a holiday level is played from: at Christmas level n opens on n December (an Advent calendar), else all on the first day. */
export function holidayLevelDay(holiday, year, n) {
  return holiday === 'christmas' ? `${year}-12-${pad(n)}` : holidayDays(holiday, year)[0];
}

/** What a holiday level has to be: { id, holiday, year, n, from, to, day, theme, difficulty, size, seed }. */
export function holidayPlan(holiday, year, n) {
  const [from, to] = holidayDays(holiday, year);
  const count = HOLIDAY_LEVELS[holiday];
  if (!Number.isInteger(n) || n < 1 || n > count) throw new Error('no such level: ' + n);
  const themes = HOLIDAY_THEMES[holiday];
  const difficulty = HOLIDAY_DIFFICULTIES[Math.floor(((n - 1) * HOLIDAY_DIFFICULTIES.length) / count)];
  return {
    id: holidayId(holiday, year, n), holiday, year, n, from, to, day: holidayLevelDay(holiday, year, n),
    theme: themes[(n - 1) % themes.length], difficulty, size: SIZE[difficulty], seed: hash(holidayId(holiday, year, n)),
  };
}

// How long one level searches: up to ATTEMPTS attempts of ROOMS rooms each (rare tiles need dozens; like the daily
// challenges), until it has a level of its difficulty: a Master level keeps the hardest of FOUND.
const ATTEMPTS = 100, ROOMS = 150;
const FOUND = { medium: 1, hard: 1, expert: 1, master: 3 };

/**
 * Generates a holiday level: { id, holiday, year, n, from, to, day, theme, rows, par, score, tier, label, mech }, or
 * null. It looks for levels of the plan's difficulty with the level's tile: the first one found, or for
 * Master the hardest of a few (the highest score). When the tile gives none, any tiles are allowed; when no attempt hits
 * the difficulty, the closest level found is taken.
 */
export function generateHoliday(holiday, year, n) {
  const plan = holidayPlan(holiday, year, n);
  const target = HOLIDAY_DIFFICULTIES.indexOf(plan.difficulty) + 2; // medium is tier 2, master tier 5
  const rng = makeRng(plan.seed);
  // better: closer to the difficulty, then harder
  const better = (a, b) => !b || Math.abs(a.tier - target) < Math.abs(b.tier - target)
    || (a.tier === b.tier && (a.score > b.score || (a.score === b.score && a.par > b.par)));
  let best = null;
  for (const feats of plan.theme === 'mixed' ? [[]] : [[plan.theme], []]) {
    let found = 0;
    for (let a = 0; a < ATTEMPTS && found < FOUND[plan.difficulty]; a++) {
      const seed = (rng() * 2 ** 32) >>> 0;
      const r = generateLevel({ size: plan.size, difficulty: plan.difficulty, feats }, { seed, target, maxTries: ROOMS, budgetMs: 1e12 });
      if (!r) continue;
      if (r.exact) found++;
      if (better(r, best)) best = r;
    }
    if (best?.tier === target) break;
  }
  if (!best) return null;
  const { id, from, to, day, theme } = plan;
  return { id, holiday, year, n, from, to, day, theme, rows: best.rows, par: best.par, score: best.score, tier: best.tier, label: best.label, mech: best.used };
}
