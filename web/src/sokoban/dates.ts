// Dates and themes of the daily challenges as players read them.
import { lang, t, tr } from './i18n';

/** A date 'YYYY-MM-DD' in the player's language; opts as for Intl.DateTimeFormat. */
export function formatDate(date: string, opts: Intl.DateTimeFormatOptions): string {
  try {
    return new Intl.DateTimeFormat(lang, { ...opts, timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
  } catch {
    return date;
  }
}

/** The name of a week's theme: a special tile, or "Mixed". */
export const themeName = (theme: string) => (theme === 'mixed' ? t('theme.mixed') : tr('feat.', theme));
