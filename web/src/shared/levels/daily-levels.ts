// A game's daily challenges on the device: one level a day, the same for everyone, made by the server. A week has a theme
// and gets harder from Monday to Sunday. "Today" is the date on this device: a challenge won on its own date counts as on
// time, one won later as late (docs/game-frame.md).
import { addDays, mondayOf } from '../../crates/core/dates.js';
import { createServerList } from '../server-list';
import { DATE } from './dates';

export type DailyOf<L> = L & { date: string; theme: string };
export type WeekOf<L> = { monday: string; theme: string | null; days: { date: string; level: DailyOf<L> | null }[] };

/** `game`: 'bubbles'. `isLevel`: whether the server's answer is a playable level; `prepare`: what the app adds to it. */
export function createDailyLevels<L extends { id: string }>(game: string, isLevel: (x: unknown) => x is L, prepare: (l: DailyOf<L>) => DailyOf<L> = (l) => l) {
  const isDaily = (x: unknown): x is DailyOf<L> => {
    const l = x as DailyOf<L>;
    return isLevel(x) && typeof l.date === 'string' && DATE.test(l.date) && typeof l.theme === 'string';
  };
  const store = createServerList(`/api/${game}/daily`, `games.${game}.daily.v1`, isDaily, prepare);
  const all = store.list;
  return {
    state: store.state,
    refresh: store.refresh,
    /** The challenge of a date. */
    find: (date: string) => store.find((x) => x.date === date),
    /** The challenge of today, when the server has one (it may still be making it). */
    of: (today: string) => all().find((l) => l.date === today) ?? null,
    /** Days in a row up to today with the challenge won on time; today counts once won. */
    streak(onTime: (id: string) => boolean, today: string): number {
      const byDate = new Map(all().map((l) => [l.date, l]));
      const won = (date: string) => { const l = byDate.get(date); return !!l && onTime(l.id); };
      let date = won(today) ? today : addDays(today, -1);
      let n = 0;
      while (won(date)) { n++; date = addDays(date, -1); }
      return n;
    },
    /** The weeks from today's back to the oldest challenge, newest first, each Monday to Sunday. */
    weeks(today: string): WeekOf<L>[] {
      const levels = all(), byDate = new Map(levels.map((l) => [l.date, l]));
      const oldest = levels.length ? levels[levels.length - 1]!.date : today;
      const out: WeekOf<L>[] = [];
      for (let monday = mondayOf(today); monday >= mondayOf(oldest); monday = addDays(monday, -7)) {
        const days = [0, 1, 2, 3, 4, 5, 6].map((i) => { const date = addDays(monday, i); return { date, level: byDate.get(date) ?? null }; });
        out.push({ monday, theme: days.find((d) => d.level)?.level!.theme ?? null, days });
        if (out.length > 520) break; // ten years: never loop on a broken date
      }
      return out;
    },
  };
}
