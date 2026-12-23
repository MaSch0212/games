// Holidays: which one is on today (from the device's own date and time), the player's switch for the decorations, and a
// way to try any of them on a locally served app (?holiday=christmas, ?today=2026-12-24 or ?today=2026-12-31T23:58;
// ?holiday=0 goes back to the real date). The shifted clock is remembered on the device, like testing mode, and moves
// on from the time it was set to, so a countdown runs. It is honoured only on localhost and the Vite dev server.
// The decorations only ever change looks: box colours, targets and tiles stay as they are.
import { createSignal } from 'solid-js';
import { onClockSkew, realNow } from './clock';
import { easterSunday as easterDate, holidayDays as holidayDates } from '../crates/core/holidays.js';

export type HolidayId = 'christmas' | 'newyear' | 'easter' | 'carnival' | 'valentine' | 'halloween' | 'aprilfools';
export const HOLIDAYS: HolidayId[] = ['christmas', 'newyear', 'easter', 'carnival', 'valentine', 'halloween', 'aprilfools'];
/** A picture for each holiday. */
export const HOLIDAY_ICON: Record<HolidayId, string> = { christmas: '🎄', newyear: '🎆', easter: '🐣', carnival: '🎭', valentine: '💝', halloween: '🎃', aprilfools: '🥸' };

const DAY = 24 * 3600 * 1000;
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d);
/** Days since 1 Jan 1970 of the calendar day of `d` (local time), so day arithmetic ignores clock changes. */
const dayNo = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);

/** A date 'YYYY-MM-DD' as a local date. */
const local = (date: string) => at(+date.slice(0, 4), +date.slice(5, 7), +date.slice(8, 10));

/** Easter Sunday of a year (Gregorian calendar, the anonymous algorithm), as a local date. */
export const easterSunday = (year: number): Date => local(easterDate(year));

/**
 * The first and last day of each holiday in `year` (both included). New Year runs from 31 December into `year` + 1.
 * The calendar is the one the server makes the holiday levels by (crates/core/holidays.js).
 */
export function holidayDays(id: HolidayId, year: number): [Date, Date] {
  const [from, to] = holidayDates(id, year) as [string, string];
  return [local(from), local(to)];
}

// One-day holidays go first: they may fall into a longer one (Valentine's Day into Carnival, April 1st into Easter week)
const ORDER: HolidayId[] = ['valentine', 'aprilfools', 'newyear', 'christmas', 'easter', 'carnival', 'halloween'];

/** The holiday on the calendar day of `date`, or null. */
export function holidayOn(date: Date): HolidayId | null {
  const n = dayNo(date), y = date.getFullYear();
  for (const id of ORDER) {
    for (const year of [y - 1, y]) { // New Year started the year before
      const [a, b] = holidayDays(id, year);
      if (n >= dayNo(a) && n <= dayNo(b)) return id;
    }
  }
  return null;
}

/** Christmas Eve to Boxing Day: the days the decorations go all out. */
export const christmasDays = (date: Date) => date.getMonth() === 11 && date.getDate() >= 24 && date.getDate() <= 26;

/** The day a preview of a holiday starts at: its first day at noon (New Year: two minutes before midnight). */
export function previewDate(id: HolidayId, from = new Date()): Date {
  const y = from.getFullYear();
  const [a] = holidayDays(id, y);
  if (id === 'newyear') return new Date(y, 11, 31, 23, 58);
  return new Date(a.getFullYear(), a.getMonth(), a.getDate(), 12);
}

// ---- the clock (shifted for previews) ----

const SHIFT = 'games.clockShift';
const OFF = 'games.holidays'; // "off" while the player switched the decorations off

/** Served from this computer, or by `pnpm dev` (the same rule as Crates' testing mode). */
function localApp(host = typeof location === 'undefined' ? '' : location.hostname) {
  return import.meta.env.DEV || host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1' || host === '[::1]' || host === '::1';
}

/** Reads ?holiday= and ?today= (local apps only): returns the shift of the clock in ms, remembered on the device. */
function readShift(): number {
  if (!localApp()) return 0;
  try {
    const q = new URLSearchParams(location.search);
    const h = q.get('holiday'), d = q.get('today');
    let target: Date | null = null, clear = false;
    if (h !== null) {
      if ((HOLIDAYS as string[]).includes(h)) target = previewDate(h as HolidayId);
      else clear = true;
    } else if (d !== null) {
      const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(d);
      if (m) target = new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 12, m[5] ? +m[5] : 0);
      else clear = true;
    }
    if (target) {
      const shift = target.getTime() - Date.now();
      localStorage.setItem(SHIFT, String(shift));
      return shift;
    }
    if (clear) { localStorage.removeItem(SHIFT); return 0; }
    return Number(localStorage.getItem(SHIFT)) || 0;
  } catch { return 0; }
}

const [shift, setShift] = createSignal(readShift());
/** Now, as the holidays see it (the real time, a wrong device clock put right, unless a preview shifted it). */
export const clockNow = () => (shift() ? new Date(Date.now() + shift()) : realNow());
/** Whether a preview shifted the clock. */
export const clockShifted = () => shift() !== 0;

const [today, setToday] = createSignal(clockNow());
/** Now, refreshed every minute (enough for the holidays; a countdown keeps its own time). */
export const now = today;
onClockSkew(() => { setToday(clockNow()); applyHoliday(); });

function readOn(): boolean {
  try { return localStorage.getItem(OFF) !== 'off'; } catch { return true; }
}
const [on, setOn] = createSignal(readOn());
/** Whether the player wants the holiday decorations (they do unless switched off in the settings). */
export const holidaysOn = on;
export function setHolidaysOn(value: boolean) {
  try {
    if (value) localStorage.removeItem(OFF);
    else localStorage.setItem(OFF, 'off');
  } catch { /* storage unavailable */ }
  setOn(value);
  applyHoliday();
}

/** A preview to pick in testing mode: a holiday from its first day, or Christmas Eve (when the decorations go all out). */
export type Preview = HolidayId | 'christmaseve';

/**
 * Shows the decorations of a holiday by shifting the holidays' clock to it, like ?holiday= (null: back to the real
 * date). Remembered on the device. Only the holidays follow the shifted clock, not the daily challenges.
 */
export function previewHoliday(p: Preview | null) {
  const at = p === 'christmaseve' ? new Date(new Date().getFullYear(), 11, 24, 12) : p ? previewDate(p) : null;
  const s = at ? at.getTime() - Date.now() : 0;
  try {
    if (s) localStorage.setItem(SHIFT, String(s));
    else localStorage.removeItem(SHIFT);
  } catch { /* storage unavailable */ }
  setShift(s);
  setToday(clockNow());
  applyHoliday();
}

/** The preview shown now (testing mode), or null: the real date. */
export function previewShown(): Preview | null {
  if (!clockShifted()) return null;
  const d = today(), h = holidayOn(d);
  return h === 'christmas' && christmasDays(d) ? 'christmaseve' : h;
}

/** The holiday the decorations show now, or null (none today, or switched off). */
export const holiday = (): HolidayId | null => (on() ? holidayOn(today()) : null);

/** Marks <html> with the holiday shown (data-holiday, and christmas-days on 24-26 December), for the styles. */
export function applyHoliday() {
  const h = holiday(), el = document.documentElement;
  if (h) el.dataset.holiday = h;
  else delete el.dataset.holiday;
  el.classList.toggle('christmas-days', h === 'christmas' && christmasDays(today()));
}

/** Keeps the date current and <html> marked (applyHoliday): every minute, right after midnight, and when the app is looked at again. */
export function watchHoliday() {
  applyHoliday();
  const tick = () => { setToday(clockNow()); applyHoliday(); };
  const wait = () => {
    const d = clockNow(), midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - d.getTime();
    setTimeout(() => { tick(); wait(); }, Math.min(60 * 1000, midnight + 50));
  };
  wait();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); }); // timers sleep with the device
  // the switch in another tab
  window.addEventListener('storage', (e) => { if (e.key === OFF) { setOn(readOn()); applyHoliday(); } });
}
