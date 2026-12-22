// Hive's daily challenges: one level a day, the same for everyone, made by the server (core/server.js,
// server/internal/daily/hive.go). A week has a theme, its cells, and its levels get harder from Monday
// (Hard) to Sunday (Expert, the biggest comb). "Today" is the date on this device: a challenge won on its own date
// counts as on time, one won later as late. Like Bubbles' (bubbles/state/daily.ts).
import { createServerList } from '../../shared/server-list';
import { addDays, mondayOf } from '../../crates/core/dates.js';
import type { HiveLevel } from '../levels';
import { DATE, isHiveLevel, labelled } from './server-level';

export { localToday } from '../../crates/state/daily';

export type HiveDaily = HiveLevel & { date: string; theme: string };

const isDaily = (x: unknown): x is HiveDaily => {
  const l = x as HiveDaily;
  return isHiveLevel(x) && typeof l.date === 'string' && DATE.test(l.date) && typeof l.theme === 'string';
};

const store = createServerList('/api/hive/daily', 'games.hive.daily.v1', isDaily, labelled);
const all = store.list;

/** The challenges served so far, newest first. */
export const dailyLevels = all;
export const dailyState = store.state;
export const refreshDaily = store.refresh;
/** The challenge of a date. */
export const findDaily = (date: string) => store.find((x) => x.date === date);
/** The challenge of today, when the server has one (it may still be making it). */
export const todaysDaily = (today: string) => all().find((l) => l.date === today) ?? null;

/**
 * The id the challenge of a date had before the levels were made anew (core/server.js MAKE): a Legacy level now
 * (state/legacy.ts), with the player's result still on it.
 */
export const legacyDailyId = (date: string) => 'hdaily-' + date;

/**
 * Days in a row up to today with the challenge won on time; today counts once won. A day counts too when its
 * challenge was won on time before the levels were made anew: the new level of that day starts without a result, but
 * the day was played.
 */
export function streak(onTime: (id: string) => boolean, today: string): number {
  const byDate = new Map(all().map((l) => [l.date, l]));
  const won = (date: string) => { const l = byDate.get(date); return (!!l && onTime(l.id)) || onTime(legacyDailyId(date)); };
  let date = won(today) ? today : addDays(today, -1);
  let n = 0;
  while (won(date)) { n++; date = addDays(date, -1); }
  return n;
}

export type Week = { monday: string; theme: string | null; days: { date: string; level: HiveDaily | null }[] };

/** The weeks from today's back to the oldest challenge, newest first, each Monday to Sunday. */
export function weeks(today: string): Week[] {
  const levels = all();
  const byDate = new Map(levels.map((l) => [l.date, l]));
  const oldest = levels.length ? levels[levels.length - 1].date : today;
  const out: Week[] = [];
  for (let monday = mondayOf(today); monday >= mondayOf(oldest); monday = addDays(monday, -7)) {
    const days = [0, 1, 2, 3, 4, 5, 6].map((i) => { const date = addDays(monday, i); return { date, level: byDate.get(date) ?? null }; });
    out.push({ monday, theme: days.find((d) => d.level)?.level!.theme ?? null, days });
    if (out.length > 520) break;
  }
  return out;
}
