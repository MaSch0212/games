// Bubbles' daily challenges: one level a day, the same for everyone, made by the server (core/server.js,
// server/internal/daily/bubbles.go). A week has a theme, one special bubble or plain bubbles, and its levels get harder
// from Monday (Medium) to Sunday (Master). "Today" is the date on this device: a challenge won on its own date counts as
// on time, one won later as late. Like Sokoban's (sokoban/state/daily.ts).
import { createServerList } from '../../shared/server-list';
import { addDays, mondayOf } from '../../sokoban/core/dates.js';
import type { BubbleLevel } from '../levels';
import { DATE, isBubbleLevel, labelled } from './server-level';

export { localToday } from '../../sokoban/state/daily';

export type BubbleDaily = BubbleLevel & { date: string; theme: string };

const isDaily = (x: unknown): x is BubbleDaily => {
  const l = x as BubbleDaily;
  return isBubbleLevel(x) && typeof l.date === 'string' && DATE.test(l.date) && typeof l.theme === 'string';
};

const store = createServerList('/api/bubbles/daily', 'games.bubbles.daily.v1', isDaily, labelled);
const all = store.list;

/** The challenges served so far, newest first. */
export const dailyLevels = all;
export const dailyState = store.state;
export const refreshDaily = store.refresh;

/** The challenge of a date. */
export const findDaily = (date: string) => store.find((x) => x.date === date);

/** The challenge of today, when the server has one (it may still be making it). */
export const todaysDaily = (today: string) => all().find((l) => l.date === today) ?? null;

/** Days in a row up to today with the challenge won on time; today counts once won. */
export function streak(onTime: (id: string) => boolean, today: string): number {
  const byDate = new Map(all().map((l) => [l.date, l]));
  const won = (date: string) => { const l = byDate.get(date); return !!l && onTime(l.id); };
  let date = won(today) ? today : addDays(today, -1);
  let n = 0;
  while (won(date)) { n++; date = addDays(date, -1); }
  return n;
}

export type Week = { monday: string; theme: string | null; days: { date: string; level: BubbleDaily | null }[] };

/** The weeks from today's back to the oldest challenge, newest first, each Monday to Sunday. */
export function weeks(today: string): Week[] {
  const levels = all();
  const byDate = new Map(levels.map((l) => [l.date, l]));
  const oldest = levels.length ? levels[levels.length - 1].date : today;
  const out: Week[] = [];
  for (let monday = mondayOf(today); monday >= mondayOf(oldest); monday = addDays(monday, -7)) {
    const days = [0, 1, 2, 3, 4, 5, 6].map((i) => { const date = addDays(monday, i); return { date, level: byDate.get(date) ?? null }; });
    out.push({ monday, theme: days.find((d) => d.level)?.level!.theme ?? null, days });
    if (out.length > 520) break; // ten years: never loop on a broken date
  }
  return out;
}
