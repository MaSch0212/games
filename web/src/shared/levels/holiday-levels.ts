// A game's holiday levels on the device: the same holidays, counts and opening days as Crates' (24 for the big holidays, 4
// on the one-day ones, Medium to Master; at Christmas level n opens on n December), made by the server a month ahead.
// While a holiday is on, a card on the Levels tab leads to its board on Challenges, Holidays, where it stays afterwards.
// The last list from the server is kept on the device, so they play offline too. "Today" is the date on this device.
import type { HolidayId } from '../holiday';
import { createServerList } from '../server-list';
import { DATE } from './dates';

export type HolidayOf<L> = L & { holiday: HolidayId; year: number; n: number; from: string; to: string; day: string };
export type HolidaySetOf<L> = { holiday: HolidayId; year: number; from: string; to: string; levels: HolidayOf<L>[] };

/** Whether a level can be played at the date: its day has come (at Christmas, its door is open). */
export const isOpen = (l: { day: string }, date: string) => l.day <= date;

/** The parameters as for createDailyLevels. */
export function createHolidayLevels<L extends { id: string }>(game: string, isLevel: (x: unknown) => x is L, prepare: (l: HolidayOf<L>) => HolidayOf<L> = (l) => l) {
  const isHoliday = (x: unknown): x is HolidayOf<L> => {
    const l = x as HolidayOf<L>;
    return isLevel(x) && typeof l.holiday === 'string' && Number.isInteger(l.year) && Number.isInteger(l.n) &&
      [l.from, l.to, l.day].every((d) => typeof d === 'string' && DATE.test(d));
  };
  const store = createServerList(`/api/${game}/holidays`, `games.${game}.holidays.v1`, isHoliday, prepare);
  return {
    /** The holiday levels served so far, the newest holiday first. */
    list: store.list,
    state: store.state,
    refresh: store.refresh,
    /** A level by its id: from the copy on the device, else from the server. */
    find: (id: string) => store.find((x) => x.id === id),
    /** The holiday sets, the newest first. */
    sets(levels: HolidayOf<L>[] = store.list()): HolidaySetOf<L>[] {
      const out: HolidaySetOf<L>[] = [];
      for (const l of levels) {
        let set = out.find((s) => s.holiday === l.holiday && s.year === l.year);
        if (!set) out.push((set = { holiday: l.holiday, year: l.year, from: l.from, to: l.to, levels: [] }));
        set.levels.push(l);
      }
      for (const s of out) s.levels.sort((a, b) => a.n - b.n);
      return out.sort((a, b) => (a.from < b.from ? 1 : a.from > b.from ? -1 : 0));
    },
    /** The level after l in its set, if it can be played at the date. */
    next(l: HolidayOf<L>, date: string, levels: HolidayOf<L>[] = store.list()): HolidayOf<L> | null {
      const next = levels.find((x) => x.holiday === l.holiday && x.year === l.year && x.n === l.n + 1);
      return next && isOpen(next, date) ? next : null;
    },
  };
}
