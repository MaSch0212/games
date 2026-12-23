// Scores of the score-based modes (Bubbles Zen and Rush) for their leaderboards: one value per game, mode and day (the
// player's local date). The server keeps the larger value of a day, so a value can be sent again and again. Every value
// waits on the device until the server took it: signed out, offline or on an error it goes out later (after signing
// in, when the network returns, with the next score), as long as the server still takes that day (a week back).
import { createEffect, createRoot, on } from 'solid-js';
import { signedIn } from './account';
import { realNow } from './clock';

const PENDING_KEY = 'games.scores.pending';
const KEEP_DAYS = 8; // the server takes days up to a week back; older ones are dropped

type Pending = Record<string, number>; // "<game>|<mode>|<day>": the largest value not sent yet

/** The local date (today's by the corrected clock), as YYYY-MM-DD. */
export function localDay(d = realNow()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function load(): Pending {
  try {
    const v = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

function store(p: Pending) {
  try {
    if (Object.keys(p).length) localStorage.setItem(PENDING_KEY, JSON.stringify(p));
    else localStorage.removeItem(PENDING_KEY);
  } catch { /* storage unavailable: the value is sent now or not at all */ }
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Drops what the server would no longer take. */
function fresh(p: Pending): Pending {
  const oldest = realNow();
  oldest.setDate(oldest.getDate() - KEEP_DAYS);
  const limit = localDay(oldest);
  return Object.fromEntries(Object.entries(p).filter(([k, v]) => {
    const day = k.split('|')[2] ?? '';
    return DAY.test(day) && day >= limit && Number.isFinite(v) && v >= 0;
  }));
}

let running: Promise<void> | null = null;
let again = false;

async function run() {
  do {
    again = false;
    if (!signedIn()) return;
    const pending = fresh(load());
    store(pending);
    for (const [key, value] of Object.entries(pending)) {
      const [game, mode, day] = key.split('|');
      let res: Response;
      try {
        res = await fetch('/api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game, mode, day, value }) });
      } catch {
        return; // offline: later
      }
      if (res.status === 401) return; // signed out elsewhere: kept for the next sign-in
      // taken, or refused for good (400: a day the server no longer takes): either way done; anything else: later
      if (!res.ok && res.status !== 400) return;
      const now = load();
      if (now[key] === value) {
        delete now[key];
        store(now);
      }
    }
  } while (again);
}

/** Sends what waits, if signed in. */
export function flushScores(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = run().catch(() => undefined).finally(() => { running = null; });
  return running;
}

/**
 * Records a result of a score-based mode: for the day (default: today, locally) the larger of this and what was sent
 * before is kept. Zen sends the day's running total of points, Rush the day's best run in milliseconds. Fire and
 * forget: never throws, and what cannot go out now goes out later.
 */
export function submitScore(game: string, mode: string, value: number, day: string = localDay()): void {
  try {
    if (!Number.isFinite(value) || value < 0 || !DAY.test(day) || !game || !mode) return;
    const key = `${game}|${mode}|${day}`;
    const pending = load();
    const v = Math.floor(value);
    if (!(pending[key] >= v)) {
      pending[key] = v;
      store(pending);
    }
    void flushScores();
  } catch { /* never in the way of the game */ }
}

/** One of the player's own results, as the server keeps it. */
export type ScoreDay = { game: string; mode: string; day: string; value: number };
const takers: ((days: ScoreDay[]) => void)[] = [];

/**
 * Hands the player's own results from the account to `take` once after every sign-in (and on start, when signed
 * in), so a device shows the totals and bests played on others. A game keeps the larger value of each day.
 */
export function onAccountScores(take: (days: ScoreDay[]) => void) {
  takers.push(take);
}

async function pull() {
  try {
    const res = await fetch('/api/scores', { cache: 'no-store' });
    if (!res.ok) return;
    const body = await res.json();
    const days = (Array.isArray(body?.scores) ? body.scores : []).filter((x: ScoreDay) =>
      x && typeof x.game === 'string' && typeof x.mode === 'string' && DAY.test(x.day) && Number.isFinite(x.value) && x.value >= 0);
    for (const take of takers) take(days);
  } catch { /* offline: next time */ }
}

/** Sends what waits on sign-in and when the network returns, and brings the account's results to this device. */
export function watchScores() {
  createRoot(() => createEffect(on(signedIn, (on) => { if (on) void flushScores().then(pull); })));
  window.addEventListener('online', () => void flushScores());
}
