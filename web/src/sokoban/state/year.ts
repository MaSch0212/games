// "Your year": a few numbers about the wins of each calendar year, shown on the overview around New Year. Kept on this
// device from the version that added it on (the synced progress has no dates), so a year may start late: `since`.
import { createSignal } from 'solid-js';

const KEY = 'games.sokoban.year';

export type YearLog = {
  /** the first day counted, YYYY-MM-DD */
  since: string;
  wins: number; moves: number; threeStars: number; flawless: number; optimal: number;
  /** the levels won this year (ids) */
  levels: string[];
  /** wins per day, YYYY-MM-DD -> count */
  days: Record<string, number>;
};

const pad = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function createYears(storage?: Storage) {
  const read = (): Record<string, YearLog> => {
    try {
      const v = JSON.parse((storage ?? localStorage).getItem(KEY)!);
      if (v && typeof v === 'object' && !Array.isArray(v)) return v;
    } catch { /* ignore */ }
    return {};
  };
  const [version, setVersion] = createSignal(0);
  return {
    /** The log of a year, or null when nothing was won in it on this device. */
    of(year: number): YearLog | null { version(); return read()[year] ?? null; },
    record(at: Date, win: { id: string; moves: number; stars: number; flawless: boolean; optimal: boolean }) {
      const all = read(), y = String(at.getFullYear()), day = dayOf(at);
      const log = all[y] ?? { since: day, wins: 0, moves: 0, threeStars: 0, flawless: 0, optimal: 0, levels: [], days: {} };
      log.wins++;
      log.moves += win.moves;
      if (win.stars === 3) log.threeStars++;
      if (win.flawless) log.flawless++;
      if (win.optimal) log.optimal++;
      if (!log.levels.includes(win.id)) log.levels.push(win.id);
      log.days[day] = (log.days[day] ?? 0) + 1;
      all[y] = log;
      try { (storage ?? localStorage).setItem(KEY, JSON.stringify(all)); } catch { /* storage unavailable */ }
      setVersion((v) => v + 1);
    },
  };
}
export const years = createYears();

/** The day with the most wins: [YYYY-MM-DD, wins], or null. */
export function bestDay(log: YearLog): [string, number] | null {
  let best: [string, number] | null = null;
  for (const [d, n] of Object.entries(log.days)) if (!best || n > best[1]) best = [d, n];
  return best;
}

/** The year "Your year" looks back on: from 27 December to 7 January, the one ending or just ended. */
export function reviewYear(d: Date): number | null {
  const m = d.getMonth(), day = d.getDate();
  if (m === 11 && day >= 27) return d.getFullYear();
  if (m === 0 && day <= 7) return d.getFullYear() - 1;
  return null;
}
