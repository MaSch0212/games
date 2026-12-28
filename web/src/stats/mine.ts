// The player's own numbers for the settings: signed in, the server adds up every device of the account; signed out, only
// what this device played in the last weeks is known.
import { createI18n } from '../shared/i18n';
import { GAMES, localDay, playedHere, sendTime } from '../shared/playtime';
import { daysBefore } from './format';

const { t } = createI18n({
  en: { 'game.crates': 'Crates', 'game.bubbles': 'Bubbles', 'game.hive': 'Hive', 'game.jewels': 'Jewels', 'game.escape': 'Escape', 'game.marbles': 'Marbles', 'game.other': 'Elsewhere in the app' },
  de: { 'game.other': 'Sonst in der App' },
});

export type DaySeconds = { day: string; seconds: number };
export type MineGame = {
  id: string; seconds: number; days: number; solved: number; daily: number; onTime: number; flawless: number; built: number; shared: number;
  /** an older server sends none of these three */
  streak?: number; bestStreak?: number; recent?: DaySeconds[];
};
export type Mine = {
  seconds: number; days: number; first: string; streak: number; bestStreak: number; achievements: number;
  games: MineGame[]; recent: DaySeconds[];
};

/** Every game, and the rest of the app. */
const KEYS = [...GAMES, 'other'];
export const gameName = (id: string) => t('game.' + id);

/** The days in a row up to today (or yesterday, while today is not played yet) and the longest run. `played` is sorted. */
function streaks(played: string[], today: string) {
  let streak = 0;
  for (let back = played.includes(today) ? 0 : 1; played.includes(daysBefore(today, back)); back++) streak++;
  let bestStreak = 0, run = 0;
  for (let i = 0; i < played.length; i++) {
    run = i > 0 && daysBefore(played[i], 1) === played[i - 1] ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
  }
  return { streak, bestStreak };
}

/** The 14 days up to today, oldest first. */
const lastDays = (today: string, seconds: (day: string) => number): DaySeconds[] =>
  Array.from({ length: 14 }, (_, i) => daysBefore(today, 13 - i)).map((day) => ({ day, seconds: seconds(day) }));

/** What this device knows on its own, in the server's shape (no levels). */
export function localStats(today = localDay(new Date())): Mine {
  const days = playedHere();
  const all = Object.keys(days).filter((d) => Object.values(days[d]).some((s) => s >= 1)).sort();
  const games = KEYS.map((id): MineGame => {
    const played = all.filter((d) => (days[d][id] ?? 0) >= 1);
    return {
      id, seconds: played.reduce((a, d) => a + days[d][id], 0), days: played.length, solved: 0, daily: 0, onTime: 0, flawless: 0, built: 0, shared: 0,
      ...streaks(played, today), recent: lastDays(today, (d) => days[d]?.[id] ?? 0),
    };
  });
  return {
    seconds: games.reduce((a, g) => a + g.seconds, 0), days: all.length, first: all[0] ?? '', ...streaks(all, today), achievements: 0, games,
    recent: lastDays(today, (d) => Object.values(days[d] ?? {}).reduce((a, b) => a + b, 0)),
  };
}

const OWN_BARS = 5, ALL_BARS_UP_TO = 6;

/** The bars of the time per game: the most played on their own, the rest together (all on their own up to six played), and the time elsewhere. */
export function barsOf(games: MineGame[]): { own: MineGame[]; rest: { count: number; seconds: number } | null; other: number } {
  const played = games.filter((g) => g.id !== 'other' && g.seconds > 0).sort((a, b) => b.seconds - a.seconds);
  const own = played.length > ALL_BARS_UP_TO ? played.slice(0, OWN_BARS) : played;
  const more = played.slice(own.length);
  return {
    own,
    rest: more.length ? { count: more.length, seconds: more.reduce((a, g) => a + g.seconds, 0) } : null,
    other: games.find((g) => g.id === 'other')?.seconds ?? 0,
  };
}

/** The numbers of the account: every device's. */
export async function accountStats(): Promise<Mine> {
  await sendTime(); // what this device played just now counts too
  const res = await fetch(`/api/account/stats?today=${localDay(new Date())}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
