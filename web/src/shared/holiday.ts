// Holidays: which one is on today (from the device's own date and time), the player's switch for the decorations, and a
// way to try any of them on a locally served app (?holiday=christmas, ?today=2026-12-24 or ?today=2026-12-31T23:58;
// ?holiday=0 goes back to the real date). The shifted clock is remembered on the device, like testing mode, and moves
// on from the time it was set to, so a countdown runs. It is honoured only on localhost and the Vite dev server.
// The decorations only ever change looks: box colours, targets and tiles stay as they are.
import { createSignal } from 'solid-js';

export type HolidayId = 'christmas' | 'newyear' | 'easter' | 'carnival' | 'valentine' | 'halloween' | 'aprilfools';
export const HOLIDAYS: HolidayId[] = ['christmas', 'newyear', 'easter', 'carnival', 'valentine', 'halloween', 'aprilfools'];

const DAY = 24 * 3600 * 1000;
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d);
/** Days since 1 Jan 1970 of the calendar day of `d` (local time), so day arithmetic ignores clock changes. */
const dayNo = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);

/** Easter Sunday of a year (Gregorian calendar, the anonymous algorithm), as a local date. */
export function easterSunday(year: number): Date {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return at(year, month, day);
}

/** The first and last day of each holiday in `year` (both included). New Year runs from 31 December into `year` + 1. */
export function holidayDays(id: HolidayId, year: number): [Date, Date] {
  const easter = easterSunday(year), off = (n: number) => new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + n);
  switch (id) {
    case 'christmas': return [at(year, 12, 1), at(year, 12, 26)]; // Advent and the Christmas days
    case 'newyear': return [at(year, 12, 31), at(year + 1, 1, 1)];
    case 'easter': return [off(-7), off(1)]; // Palm Sunday to Easter Monday
    case 'carnival': return [off(-52), off(-47)]; // Weiberfastnacht to Shrove Tuesday
    case 'valentine': return [at(year, 2, 14), at(year, 2, 14)];
    case 'halloween': return [at(year, 10, 29), at(year, 10, 31)];
    case 'aprilfools': return [at(year, 4, 1), at(year, 4, 1)];
  }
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

/** Served from this computer, or by `pnpm dev` (the same rule as Sokoban's testing mode). */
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

const shift = readShift();
/** Now, as the holidays see it (the real time unless a preview shifted it). */
export const clockNow = () => new Date(Date.now() + shift);
/** Whether a preview shifted the clock. */
export const clockShifted = () => shift !== 0;

const [today, setToday] = createSignal(clockNow());
/** Now, refreshed every minute (enough for the holidays; a countdown keeps its own time). */
export const now = today;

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

/** The holiday the decorations show now, or null (none today, or switched off). */
export const holiday = (): HolidayId | null => (on() ? holidayOn(today()) : null);

/** Marks <html> with the holiday shown (data-holiday, and christmas-days on 24-26 December), for the styles. */
export function applyHoliday() {
  const h = holiday(), el = document.documentElement;
  if (h) el.dataset.holiday = h;
  else delete el.dataset.holiday;
  el.classList.toggle('christmas-days', h === 'christmas' && christmasDays(today()));
}

/** Keeps the date current and <html> marked (applyHoliday). */
export function watchHoliday() {
  applyHoliday();
  setInterval(() => { setToday(clockNow()); applyHoliday(); }, 60 * 1000);
  // the switch in another tab
  window.addEventListener('storage', (e) => { if (e.key === OFF) { setOn(readOn()); applyHoliday(); } });
}
