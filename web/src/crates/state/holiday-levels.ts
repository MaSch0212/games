// The holiday levels: 24 for each big holiday, 4 on the one-day holidays, Medium to Master, the same for everyone, made by the server a month ahead
// (core/holidays.js, server/internal/daily/holiday.go). Each opens on its day: at Christmas level n on n December (an
// Advent calendar), at the other holidays all on the first day. While the holiday is on, a card on the Levels tab
// leads to them on Challenges, Holidays, where they stay afterwards. The last list from the server is kept on the device, so they play offline too.
// "Today" is the date on this device, like for the daily challenges.
import { createSignal } from 'solid-js';
import type { HolidayId } from '../../shared/holiday';
import type { LevelDef } from './types';

export type HolidayLevel = {
  id: string; holiday: HolidayId; year: number; n: number; from: string; to: string; day: string; theme: string;
  rows: string[]; par: number; score: number; tier: number; label: string; mech: string[];
};

/** A holiday's levels of one year, in order. */
export type HolidaySet = { holiday: HolidayId; year: number; from: string; to: string; levels: HolidayLevel[] };

const KEY = 'games.crates.holidays.v2';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function isLevel(x: unknown): x is HolidayLevel {
  const l = x as HolidayLevel;
  return !!l && typeof l.id === 'string' && typeof l.holiday === 'string' && Number.isInteger(l.year) && Number.isInteger(l.n) &&
    typeof l.from === 'string' && DATE.test(l.from) && typeof l.to === 'string' && DATE.test(l.to) && typeof l.day === 'string' && DATE.test(l.day) &&
    Array.isArray(l.rows) && l.rows.every((r) => typeof r === 'string') && Number.isInteger(l.par) && l.par >= 1 &&
    Number.isInteger(l.tier) && typeof l.label === 'string' && Array.isArray(l.mech);
}

function read(): HolidayLevel[] {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)!);
    if (Array.isArray(s)) return s.filter(isLevel);
  } catch { /* ignore */ }
  return [];
}

const [list, setList] = createSignal<HolidayLevel[]>(read());
const [state, setState] = createSignal<'idle' | 'loading' | 'ok' | 'offline'>('idle');
let loading: Promise<void> | null = null;

/** The holiday levels served so far, the newest holiday first: the server's latest answer, or the copy on the device. */
export const holidayLevels = list;
export const holidayState = state;

/** Asks the server for the current list. */
export function refreshHolidays(): Promise<void> {
  loading ??= (async () => {
    setState('loading');
    try {
      const res = await fetch('/api/holidays', { cache: 'no-store' });
      const body = res.ok ? await res.json() : null;
      if (!Array.isArray(body?.levels)) { setState('offline'); return; }
      const levels = body.levels.filter(isLevel);
      setList(levels);
      setState('ok');
      try { localStorage.setItem(KEY, JSON.stringify(levels)); } catch { /* storage full or unavailable */ }
    } catch {
      setState('offline');
    }
  })().finally(() => { loading = null; });
  return loading;
}

/** The level as the game plays it. */
export const holidayDef = (l: HolidayLevel): LevelDef =>
  ({ id: l.id, rows: l.rows, par: l.par, score: l.score, tier: l.tier, label: l.label, mech: l.mech });

/** The holiday sets, the newest first. */
export function holidaySets(levels = list()): HolidaySet[] {
  const out: HolidaySet[] = [];
  for (const l of levels) {
    let set = out.find((s) => s.holiday === l.holiday && s.year === l.year);
    if (!set) out.push((set = { holiday: l.holiday, year: l.year, from: l.from, to: l.to, levels: [] }));
    set.levels.push(l);
  }
  for (const s of out) s.levels.sort((a, b) => a.n - b.n);
  return out.sort((a, b) => (a.from < b.from ? 1 : a.from > b.from ? -1 : 0));
}

/** The set of the holiday that is on at the date 'YYYY-MM-DD' (this device's), if the server has it. */
export const holidaySetOn = (date: string, sets = holidaySets()) => sets.find((s) => s.from <= date && date <= s.to) ?? null;

/** The sets of the holidays that are over at the date, the newest first: these are on Challenges, Holidays. */
export const pastHolidaySets = (date: string, sets = holidaySets()) => sets.filter((s) => s.to < date);

/** Whether a level can be played at the date: its day has come (at Christmas, its door is open). */
export const isOpen = (l: HolidayLevel, date: string) => l.day <= date;

/** The level after l in its set, if it can be played at the date. */
export function nextHolidayLevel(l: HolidayLevel, date: string, levels = list()): HolidayLevel | null {
  const next = levels.find((x) => x.holiday === l.holiday && x.year === l.year && x.n === l.n + 1);
  return next && isOpen(next, date) ? next : null;
}

/** A level by its id: from the copy on the device, else from the server. */
export async function findHolidayLevel(id: string): Promise<HolidayLevel | null> {
  const known = list().find((l) => l.id === id);
  if (known) return known;
  await refreshHolidays();
  return list().find((l) => l.id === id) ?? null;
}
