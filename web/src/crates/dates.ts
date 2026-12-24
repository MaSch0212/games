// Dates and themes of the daily challenges as players read them.
import { now } from '../shared/holiday';
import { dateLang } from '../shared/i18n';
import { lang, t, tr } from './i18n';

/** A date 'YYYY-MM-DD' in the player's language; opts as for Intl.DateTimeFormat. */
export function formatDate(date: string, opts: Intl.DateTimeFormatOptions): string {
  try {
    return new Intl.DateTimeFormat(dateLang(lang), { ...opts, timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
  } catch {
    return date;
  }
}

/** A date for a title, which never breaks over two lines ("20. Dez."): opts as for Intl.DateTimeFormat. */
export function titleDate(date: string, opts: Intl.DateTimeFormatOptions): string {
  return formatDate(date, opts).replace(/ /g, '\u00a0');
}

/** A challenge's whole date in a title: the day and the month stay together, the year stands there only when it is another one ("24. Dezember"). */
export const wholeDate = (date: string) =>
  titleDate(date, { day: 'numeric', month: 'long' }) + (date.startsWith(String(now().getFullYear())) ? '' : ` ${date.slice(0, 4)}`);

/** Two dates 'YYYY-MM-DD' as a range in the player's language ("14 – 20 Dec"); opts as for Intl.DateTimeFormat. */
export function formatDateRange(from: string, to: string, opts: Intl.DateTimeFormatOptions): string {
  try {
    return new Intl.DateTimeFormat(dateLang(lang), { ...opts, timeZone: 'UTC' }).formatRange(new Date(from + 'T00:00:00Z'), new Date(to + 'T00:00:00Z'));
  } catch {
    return `${formatDate(from, opts)} – ${formatDate(to, opts)}`;
  }
}

/** The name of a week's theme: its special tiles ("ice+belt": "Ice + Conveyor belts"), or "Classic" without any. */
export const themeName = (theme: string) =>
  theme === 'plain' ? t('theme.plain') : theme.split('+').map((f) => tr('feat.', f)).join(' + ');
