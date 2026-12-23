// Syncs the achievements with the signed-in account: sends this device's counters and everything earned, takes in what
// the other devices earned and counted. Merging keeps the best of both sides, so sending everything is safe. Testing
// mode never syncs (the store it uses is a copy of its own).
import { createEffect, createRoot, on } from 'solid-js';
import { signedIn } from '../shared/account';
import { achievements as defaultStore, type Achievements } from './store';

const DELAY = 2000; // the counters change with almost every move: a few moves go out as one sync

export function createAchievementSync(store: Achievements = defaultStore) {
  let running: Promise<void> | null = null;
  let again = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function run() {
    do {
      again = false;
      if (!signedIn()) return;
      // a counter every device sends, so the account knows how many devices play (Everywhere)
      const body = store.snapshot();
      body.counters['global.device'] = 1;
      let res: Response;
      try {
        res = await fetch('/api/achievements', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      } catch {
        return; // offline: the next change, the network coming back or the app coming to the front tries again
      }
      if (!res.ok) return;
      try {
        store.absorb(await res.json());
      } catch { /* not the server's answer (a login page in between) */ }
    } while (again);
  }

  function now(): Promise<void> {
    clearTimeout(timer);
    if (running) {
      again = true;
      return running;
    }
    running = run().finally(() => { running = null; });
    return running;
  }

  function soon() {
    clearTimeout(timer);
    timer = setTimeout(() => void now(), DELAY);
  }

  return { now, soon };
}

export const achievementSync = createAchievementSync();

/** Syncs on sign-in, after changes, when the network returns and when the app comes to the front or leaves it. */
export function watchAchievementSync() {
  createRoot(() => createEffect(on(signedIn, (on) => { if (on) void achievementSync.now(); })));
  defaultStore.onChange(achievementSync.soon);
  window.addEventListener('online', () => void achievementSync.now());
  document.addEventListener('visibilitychange', () => void achievementSync.now());
}

/** How many players hold each tier; null when the server cannot tell (no sign-in, offline). */
export type Stats = { players: Record<string, number>; earned: Record<string, number[]> };

export async function loadStats(): Promise<Stats | null> {
  try {
    const res = await fetch('/api/achievements/stats', { cache: 'no-store' });
    if (!res.ok) return null;
    const body = await res.json();
    if (!body || typeof body.players !== 'object' || typeof body.earned !== 'object') return null;
    return body;
  } catch {
    return null;
  }
}

/** The share of a game's players (0 to 100) who hold a tier, or null without numbers. */
export function share(stats: Stats | null | undefined, game: string, id: string, tier: number): number | null {
  const players = stats?.players?.[game] ?? 0;
  if (!players) return null;
  const n = stats?.earned?.[id]?.[tier] ?? 0;
  return Math.min(100, (n / players) * 100);
}

/** A player among Top collectors, and all of them: at most 200, with the asking player's own entry even further down. */
export type Collector = { rank: number; username: string; achievements: number; medals: Record<'gold' | 'silver' | 'bronze', number>; me?: boolean };
export type Collectors = { count: number; entries: Collector[]; me: Collector | null };

/** The players with the most achievements; 'offline' when nothing answered, null when the server has no such list (an older one). */
export async function loadCollectors(): Promise<Collectors | 'offline' | null> {
  const res = await fetch('/api/achievements/players', { cache: 'no-store' }).catch(() => null);
  if (!res) return 'offline';
  const body = res.ok ? await res.json().catch(() => null) : null;
  return Array.isArray(body?.entries) ? body : null;
}
