// Numbers and times for the statistics, in the player's language.
import { dateLang } from '../shared/i18n';

/** A time in seconds: "45 s", "12 min", "3 h 05 min"; short: whole hours from 10 h on ("12 h"). */
export function duration(seconds: number, lang: string, short = false): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return s ? `${s} s` : '0 min';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (short && h >= 10) return `${Math.round(m / 60).toLocaleString(lang)} h`;
  return `${h.toLocaleString(lang)} h ${String(m % 60).padStart(2, '0')} min`;
}

/** Hours with one decimal, for totals: "1,234.5 h". */
export const hours = (seconds: number, lang: string) =>
  `${(seconds / 3600).toLocaleString(lang, { maximumFractionDigits: seconds < 36000 ? 1 : 0 })} h`;

/** A share as a percentage, "—" when nobody could be counted. */
export const percent = (part: number, whole: number, lang: string) =>
  whole > 0 ? (part / whole).toLocaleString(lang, { style: 'percent', maximumFractionDigits: 0 }) : '—';

/** A day (YYYY-MM-DD) as a short date: "21 Dec" / "21. Dez.". */
export const shortDay = (day: string, lang: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  new Date(day + 'T12:00:00').toLocaleDateString(dateLang(lang), opts);

/** The date a number of days before a day (YYYY-MM-DD), in the device's time zone. */
export function daysBefore(day: string, n: number): string {
  const t = new Date(day + 'T12:00:00');
  t.setDate(t.getDate() - n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}
