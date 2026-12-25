// Escape's holiday levels: the same holidays, counts and opening days as Crates' (24 for the big holidays, 4 on the
// one-day ones, Medium to Master; at Christmas level n opens on n December), made by the server a month ahead
// (core/server.js, server/internal/daily/escape.go). While a holiday is on, a card on the Levels tab leads to
// its board on Challenges, Holidays, where it stays afterwards. The last list from the server is kept on the device, so they play offline too.
// "Today" is the date on this device, like for Crates'.
import type { HolidayId } from '../../shared/holiday';
import { createServerList } from '../../shared/server-list';
import type { EscapeLevel } from '../levels';
import { DATE, isEscapeLevel, labelled } from './server-level';

export type EscapeHolidayLevel = EscapeLevel & { holiday: HolidayId; year: number; n: number; from: string; to: string; day: string };
export type EscapeHolidaySet = { holiday: HolidayId; year: number; from: string; to: string; levels: EscapeHolidayLevel[] };

const isHoliday = (x: unknown): x is EscapeHolidayLevel => {
  const l = x as EscapeHolidayLevel;
  return isEscapeLevel(x) && typeof l.holiday === 'string' && Number.isInteger(l.year) && Number.isInteger(l.n) &&
    [l.from, l.to, l.day].every((d) => typeof d === 'string' && DATE.test(d));
};

const store = createServerList('/api/escape/holidays', 'games.escape.holidays.v1', isHoliday, labelled);
const list = store.list;

export const holidayState = store.state;
export const refreshHolidays = store.refresh;

/** A level by its id: from the copy on the device, else from the server. */
export const findHolidayLevel = (id: string) => store.find((x) => x.id === id);

/** The holiday sets, the newest first. */
export function holidaySets(levels = list()): EscapeHolidaySet[] {
  const out: EscapeHolidaySet[] = [];
  for (const l of levels) {
    let set = out.find((s) => s.holiday === l.holiday && s.year === l.year);
    if (!set) out.push((set = { holiday: l.holiday, year: l.year, from: l.from, to: l.to, levels: [] }));
    set.levels.push(l);
  }
  for (const s of out) s.levels.sort((a, b) => a.n - b.n);
  return out.sort((a, b) => (a.from < b.from ? 1 : a.from > b.from ? -1 : 0));
}

/** Whether a level can be played at the date: its day has come (at Christmas, its door is open). */
export const isOpen = (l: { day: string }, date: string) => l.day <= date;

/** The level after l in its set, if it can be played at the date. */
export function nextHolidayLevel(l: EscapeHolidayLevel, date: string, levels = list()): EscapeHolidayLevel | null {
  const next = levels.find((x) => x.holiday === l.holiday && x.year === l.year && x.n === l.n + 1);
  return next && isOpen(next, date) ? next : null;
}
