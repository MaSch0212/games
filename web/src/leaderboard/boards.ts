// The boards as the server sends them (GET /api/leaderboard), and how their values are written. Only players who chose a
// username are on them, under that name alone; the server never sends anything else about them.
import { detectLang } from '../shared/i18n';
import { flushScores } from '../shared/scores';

/** `next`, on the own entry only: the next player ahead and how far it is to them (missing for the first). */
export type Entry = {
  rank: number; username: string; score: number; stars: number; badges: number; solved: number; me?: boolean;
  next?: { rank: number; username: string; behind: number };
};
/**
 * A board of a score-based mode has mode and unit; score is then its value in that unit, the other stats are 0.
 * A board with a mode and no unit is one more board of levels of that game (Hive's Legacy).
 */
export type Board = { game: string; mode?: string; unit?: 'points' | 'ms'; levels: number; entries: Entry[]; me: Entry | null };

const lang = detectLang();
export const fmt = (n: number) => n.toLocaleString(lang);
/** A large number in fewer letters: 12.3k, 1.2M (rounded down); the number itself where that saves none (12.345 beside "12,3 Tsd."). */
export function short(n: number, l: string = lang): string {
  const full = n.toLocaleString(l), of = (d: number) => (Math.floor(n / (d / 10)) / 10).toLocaleString(l);
  const less = n >= 1e6 ? of(1e6) + (l === 'de' ? '\u00A0Mio.' : 'M') : n >= 1000 ? of(1000) + (l === 'de' ? '\u00A0Tsd.' : 'k') : full;
  return less.length < full.length ? less : full;
}
/** A time in milliseconds as m:ss, or h:mm:ss from an hour on. */
export const fmtTime = (ms: number) => {
  const s = Math.floor(Math.max(0, ms) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
};

/** The id of a board: the game, or "<game>-<mode>"; also the page's hash. */
export const keyOf = (b: Board) => (b.mode ? `${b.game}-${b.mode}` : b.game);
export const timed = (b: Board) => b.unit === 'ms';
/** A score-based mode's board (Zen, Rush): one value per player, no stars, badges or levels. */
export const scored = (b: Board) => !!b.unit;
/** A board's value as shown: a time, or a number. */
export const show = (b: Board, n: number) => (timed(b) ? fmtTime(n) : fmt(n));

/** Rejects with a TypeError when the server was not reached (fetch's own), else with what was wrong with its answer. */
export async function loadBoards(): Promise<Board[]> {
  const res = await fetch('/api/leaderboard', { cache: 'no-store' });
  if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
  const body = await res.json();
  if (!Array.isArray(body?.boards)) throw new Error('invalid answer');
  return body.boards;
}
/** The player's place on a mode's board once the results waiting on the device are in; 0: none, or it cannot be known now. */
export const myRank = (game: string, mode: string): Promise<number> => flushScores().then(loadBoards)
  .then((all) => all.find((b) => b.game === game && b.mode === mode)?.me?.rank ?? 0)
  .catch((e) => { console.warn(`The place on the leaderboard ${game}-${mode} is not known`, e); return 0; });
