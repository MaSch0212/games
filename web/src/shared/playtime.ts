// Time played, for the statistics: per game and day (the device's own date), counted only while the app is in front
// and the player did something in the last few minutes, so a tab left open counts nothing. Sent to the server with a
// random id of this device (not the account's): nothing else about the device goes along. Signed in, the server adds
// the device's time to the account, for the player's own statistics in the settings. The server keeps the larger
// total per day, so sending a day again changes nothing; offline, the days wait on the device.
import { uuid } from './uuid';

const KEY = 'games.playtime';
/** Without input for this long, the time stops counting (thinking over a level for a while still counts). */
export const IDLE_MS = 3 * 60_000;
const TICK_MS = 5_000;
const SEND_MS = 2 * 60_000;
/** Days kept on the device: the server takes nothing older than 60. */
const KEEP_DAYS = 40;

export const GAMES = ['crates', 'bubbles', 'hive'] as const;
export type PlayGame = (typeof GAMES)[number] | 'other';

type Saved = { device: string; days: Record<string, Record<string, number>>; sent: Record<string, Record<string, number>> };

/** The game a page belongs to: a game's own pages, 'other' for the rest of the app, null for none (the admin pages). */
export function gameOf(path: string): PlayGame | null {
  const first = path.split('/')[1] ?? '';
  if (first === 'admin') return null;
  if (first === 'sokoban') return 'crates'; // the former address, until it redirects
  return (GAMES as readonly string[]).includes(first) ? (first as PlayGame) : 'other';
}

/** A date as YYYY-MM-DD, in the device's time zone. */
export const localDay = (t: Date) =>
  `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;

function load(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (v && typeof v.device === 'string' && v.days && typeof v.days === 'object') return { device: v.device, days: v.days, sent: v.sent ?? {} };
  } catch { /* storage unavailable or broken: start over */ }
  return { device: uuid(), days: {}, sent: {} };
}

function save(s: Saved) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
}

/** Seconds played on this device per day and game (for tests and the settings when signed out). */
export function playedHere(): Record<string, Record<string, number>> {
  return load().days;
}

/** The account was deleted: the time so far stays on the server without it; from here on this is a device never seen. */
export function forgetPlayTime() {
  try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
}

/** Adds seconds to a day's game, and forgets days too old to send. */
export function addTime(game: PlayGame, seconds: number, now = new Date()) {
  if (seconds <= 0) return;
  const s = load();
  const day = localDay(now);
  const d = (s.days[day] ??= {});
  d[game] = Math.min(86400, Math.round(((d[game] ?? 0) + seconds) * 10) / 10);
  const oldest = localDay(new Date(now.getTime() - KEEP_DAYS * 86400_000));
  for (const k of Object.keys(s.days)) if (k < oldest) { delete s.days[k]; delete s.sent[k]; }
  save(s);
}

/** What the server has not got yet: each day and game whose whole seconds grew since the last send. */
export function unsent(): { device: string; entries: { day: string; game: string; seconds: number }[] } {
  const s = load();
  const entries = [];
  for (const [day, games] of Object.entries(s.days)) {
    for (const [game, secs] of Object.entries(games)) {
      const whole = Math.floor(secs);
      if (whole > 0 && whole > (s.sent[day]?.[game] ?? 0)) entries.push({ day, game, seconds: whole });
    }
  }
  return { device: s.device, entries };
}

function markSent(entries: { day: string; game: string; seconds: number }[]) {
  const s = load();
  for (const e of entries) (s.sent[e.day] ??= {})[e.game] = Math.max(s.sent[e.day]?.[e.game] ?? 0, e.seconds);
  save(s);
}

/** Sends what is new. beacon: the page is going away; the browser sends it on its own and nothing is marked. */
export async function sendTime(beacon = false): Promise<void> {
  const body = unsent();
  if (!body.entries.length) return;
  const json = JSON.stringify(body);
  if (beacon && typeof navigator.sendBeacon === 'function') {
    navigator.sendBeacon('/api/activity', new Blob([json], { type: 'application/json' }));
    return;
  }
  try {
    const res = await fetch('/api/activity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json, keepalive: true });
    if (res.ok) markSent(body.entries);
  } catch { /* offline: the next send takes it along */ }
}

let started = false;

/** Starts counting (once, from main.tsx). */
export function watchPlayTime() {
  if (started) return;
  started = true;
  let lastInput = Date.now();
  let lastTick = Date.now();
  const input = () => { lastInput = Date.now(); };
  for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) addEventListener(e, input, { passive: true, capture: true });
  setInterval(() => {
    const now = Date.now();
    const elapsed = Math.min(now - lastTick, 2 * TICK_MS) / 1000; // a sleeping device counts nothing for the gap
    lastTick = now;
    if (document.visibilityState !== 'visible' || now - lastInput > IDLE_MS) return;
    const game = gameOf(location.pathname);
    if (game) addTime(game, elapsed);
  }, TICK_MS);
  setInterval(() => void sendTime(), SEND_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void sendTime(true);
    else { lastInput = lastTick = Date.now(); void sendTime(); }
  });
  void sendTime();
}
