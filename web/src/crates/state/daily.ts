// The daily challenges: one generated level per day, the same for everyone, made by the server (server/internal/daily).
// The last list from the server is kept on the device, so they play offline too. "Today" is the date on this device: a
// challenge solved on its own date counts as on time, one solved later as late.
import { createSignal } from 'solid-js';
import { noteServerTime, realNow } from '../../shared/clock';
import { addDays, mondayOf } from '../core/dates.js';
import type { LevelDef } from './types';

export type DailyLevel = {
  id: string; date: string; theme: string; rows: string[];
  par: number; score: number; tier: number; label: string; mech: string[];
};

const KEY = 'games.crates.daily.v1';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function isDaily(x: unknown): x is DailyLevel {
  const l = x as DailyLevel;
  return !!l && typeof l.id === 'string' && typeof l.date === 'string' && DATE.test(l.date) && typeof l.theme === 'string' &&
    Array.isArray(l.rows) && l.rows.every((r) => typeof r === 'string') && Number.isInteger(l.par) && l.par >= 1 &&
    Number.isInteger(l.tier) && typeof l.label === 'string' && Array.isArray(l.mech);
}

function read(): DailyLevel[] {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)!);
    if (Array.isArray(s)) return s.filter(isDaily);
  } catch { /* ignore */ }
  return [];
}

const [list, setList] = createSignal<DailyLevel[]>(read());
const [state, setState] = createSignal<'idle' | 'loading' | 'ok' | 'offline'>('idle');
let loading: Promise<void> | null = null;

/** The challenges served so far, newest first: the server's latest answer, or the copy on the device. */
export const dailyLevels = list;
export const dailyState = state;

/** Asks the server for the current list. */
export function refreshDaily(): Promise<void> {
  loading ??= (async () => {
    setState('loading');
    try {
      const sent = Date.now();
      const res = await fetch('/api/daily', { cache: 'no-store' });
      noteServerTime(res, sent);
      const body = res.ok ? await res.json() : null;
      if (!Array.isArray(body?.levels)) { setState('offline'); return; }
      const levels = body.levels.filter(isDaily);
      setList(levels);
      setState('ok');
      try { localStorage.setItem(KEY, JSON.stringify(levels)); } catch { /* storage full or unavailable */ }
    } catch {
      setState('offline');
    }
  })().finally(() => { loading = null; });
  return loading;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** The date where the player is, 'YYYY-MM-DD' (a wrong device clock put right by the server's). */
export function localToday(now = realNow()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The level as the game plays it. */
export const dailyDef = (l: DailyLevel): LevelDef =>
  ({ id: l.id, rows: l.rows, par: l.par, score: l.score, tier: l.tier, label: l.label, mech: l.mech });

/** The challenge of a date: from the copy on the device, else from the server. */
export async function findDaily(date: string): Promise<DailyLevel | null> {
  const known = list().find((l) => l.date === date);
  if (known) return known;
  await refreshDaily();
  return list().find((l) => l.date === date) ?? null;
}

/** The challenge of today on this device, when the server has one (it may still be generating it). */
export const todaysDaily = (today = localToday()) => list().find((l) => l.date === today) ?? null;

/**
 * Days in a row up to today with the challenge solved on time. Today only counts once solved: until then the streak
 * ending yesterday still stands.
 */
export function streak(onTime: (id: string) => boolean, today = localToday()): number {
  const byDate = new Map(list().map((l) => [l.date, l]));
  const solved = (date: string) => { const l = byDate.get(date); return !!l && onTime(l.id); };
  let date = solved(today) ? today : addDays(today, -1);
  let n = 0;
  while (solved(date)) { n++; date = addDays(date, -1); }
  return n;
}

export type Week = { monday: string; theme: string | null; days: { date: string; level: DailyLevel | null }[] };

/** The weeks from today's back to the oldest challenge, newest first, each Monday to Sunday. */
export function weeks(today = localToday()): Week[] {
  const levels = list();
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
