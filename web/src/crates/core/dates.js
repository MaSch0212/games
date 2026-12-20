// Dates 'YYYY-MM-DD' for the daily challenges, without time zones: a date is a calendar day, the same everywhere.
// Kept apart from daily.js, which brings the generator with it.

// 2024-01-01 is a Monday: weeks are counted from it
const EPOCH = Date.UTC(2024, 0, 1);
const DAY = 86400000;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Days since 2024-01-01 for a date 'YYYY-MM-DD', or null when it is not a real date. */
export function dayNumber(date) {
  const m = DATE.exec(date);
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return Math.round((t - EPOCH) / DAY);
}

/** The date 'YYYY-MM-DD' of a day number. */
export function dateOf(n) {
  return new Date(EPOCH + n * DAY).toISOString().slice(0, 10);
}

/** The date n days after (or before) date. */
export const addDays = (date, n) => dateOf(dayNumber(date) + n);

/** 0 for Monday … 6 for Sunday. */
export const weekday = (date) => ((dayNumber(date) % 7) + 7) % 7;

/** The Monday of the week date is in. */
export const mondayOf = (date) => addDays(date, -weekday(date));
