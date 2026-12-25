// The player's own numbers for the settings: signed in, the server adds up every device of the account; signed out, only
// what this device played in the last weeks is known.
import { createI18n } from '../shared/i18n';
import { GAMES, localDay, playedHere, sendTime } from '../shared/playtime';
import { daysBefore } from './format';

const { t } = createI18n({
  en: { 'game.crates': 'Crates', 'game.bubbles': 'Bubbles', 'game.hive': 'Hive', 'game.jewels': 'Jewels', 'game.escape': 'Escape', 'game.other': 'Elsewhere in the app' },
  de: { 'game.other': 'Sonst in der App' },
});

export type MineGame = { id: string; seconds: number; days: number; solved: number; daily: number; onTime: number; flawless: number; built: number; shared: number };
export type Mine = {
  seconds: number; days: number; first: string; streak: number; bestStreak: number; achievements: number;
  games: MineGame[]; recent: { day: string; seconds: number }[];
};

/** Every game, and the rest of the app. */
const KEYS = [...GAMES, 'other'];
export const gameName = (id: string) => t('game.' + id);

/** What this device knows on its own, in the server's shape (no levels). */
export function localStats(today = localDay(new Date())): Mine {
  const days = playedHere();
  const games = new Map<string, MineGame>(KEYS.map((id) => [id, { id, seconds: 0, days: 0, solved: 0, daily: 0, onTime: 0, flawless: 0, built: 0, shared: 0 }]));
  const played = Object.keys(days).filter((d) => Object.values(days[d]).some((s) => s >= 1)).sort();
  let seconds = 0;
  for (const d of played) {
    for (const [g, s] of Object.entries(days[d])) {
      const v = games.get(g);
      if (!v || s < 1) continue;
      v.seconds += s;
      v.days++;
      seconds += s;
    }
  }
  let streak = 0;
  for (let back = played.includes(today) ? 0 : 1; played.includes(daysBefore(today, back)); back++) streak++;
  let best = 0, run = 0;
  for (let i = 0; i < played.length; i++) {
    run = i > 0 && daysBefore(played[i], 1) === played[i - 1] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  const recent = Array.from({ length: 14 }, (_, i) => {
    const day = daysBefore(today, 13 - i);
    return { day, seconds: Object.values(days[day] ?? {}).reduce((a, b) => a + b, 0) };
  });
  return { seconds, days: played.length, first: played[0] ?? '', streak, bestStreak: best, achievements: 0, games: [...games.values()], recent };
}

/** The numbers of the account: every device's. */
export async function accountStats(): Promise<Mine> {
  await sendTime(); // what this device played just now counts too
  const res = await fetch(`/api/account/stats?today=${localDay(new Date())}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
