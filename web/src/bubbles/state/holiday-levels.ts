// Bubbles' holiday levels: the same holidays, counts and opening days as Sokoban's (24 for the big holidays, 4 on the
// one-day ones, Medium to Master; at Christmas level n opens on n December). Made by tools/bubbles/build-holidays.mjs
// into holidays.json, which is loaded only when it is needed (it is larger than the campaign). "Today" is the date on
// this device, like for Sokoban's.
import { createSignal } from 'solid-js';
import type { HolidayId } from '../../shared/holiday';
import { LABELS } from '../core/tiers.js';
import type { BubbleLevel } from '../levels';

export type BubbleHolidayLevel = BubbleLevel & { holiday: HolidayId; year: number; n: number; from: string; to: string; day: string };
export type BubbleHolidaySet = { holiday: HolidayId; year: number; from: string; to: string; levels: BubbleHolidayLevel[] };

const [list, setList] = createSignal<BubbleHolidayLevel[]>([]);
let loading: Promise<BubbleHolidayLevel[]> | null = null;

/** Loads the holiday levels (once). */
export function loadHolidays(): Promise<BubbleHolidayLevel[]> {
  loading ??= import('../holidays.json').then((m) => {
    const levels = (m.default as Omit<BubbleHolidayLevel, 'label'>[]).map((l) => ({ ...l, label: LABELS[l.tier - 1] }) as BubbleHolidayLevel);
    setList(levels);
    return levels;
  });
  return loading;
}
export const holidayLevels = list;

/** The holiday sets, the newest first. */
export function holidaySets(levels = list()): BubbleHolidaySet[] {
  const out: BubbleHolidaySet[] = [];
  for (const l of levels) {
    let set = out.find((s) => s.holiday === l.holiday && s.year === l.year);
    if (!set) out.push((set = { holiday: l.holiday, year: l.year, from: l.from, to: l.to, levels: [] }));
    set.levels.push(l);
  }
  for (const s of out) s.levels.sort((a, b) => a.n - b.n);
  return out.sort((a, b) => (a.from < b.from ? 1 : a.from > b.from ? -1 : 0));
}

/** The set of the holiday that is on at the date 'YYYY-MM-DD' (this device's). */
export const holidaySetOn = (date: string, sets = holidaySets()) => sets.find((s) => s.from <= date && date <= s.to) ?? null;

/** Whether a level can be played at the date: its day has come (at Christmas, its door is open). */
export const isOpen = (l: { day: string }, date: string) => l.day <= date;

/** The level after l in its set, if it can be played at the date. */
export function nextHolidayLevel(l: BubbleHolidayLevel, date: string, levels = list()): BubbleHolidayLevel | null {
  const next = levels.find((x) => x.holiday === l.holiday && x.year === l.year && x.n === l.n + 1);
  return next && isOpen(next, date) ? next : null;
}
