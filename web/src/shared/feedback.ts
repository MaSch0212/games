// Feedback: a bug or a wish becomes a public issue on GitHub, posted by the server's GitHub App (server/internal/feedback),
// so nobody needs an account there. Without an app on the server nothing of it is shown; what the server last said is
// kept on the device. The dialog is FeedbackDialog.tsx; where it is opened from says what is sent along.
import { createSignal } from 'solid-js';
import { signedIn } from './account';
import { layout, playLayout } from './layout';
import { leftHanded, touchScreen } from './prefs';
import { theme } from './theme';
import { serverVersions } from './versions';

export type Kind = 'bug' | 'change';
/** `game`: its id; `level`: its name as the head shows it; `state`: the level and what was played of it. */
export type From = { place: 'Home page' | 'Overview' | 'Play area'; game?: string; level?: string; state?: unknown };
/** All that is sent beside the player's own words, as the dialog shows it. In English: it is read on GitHub. */
export type About = { game: string; details: [name: string, value: string][]; state?: string };
/** `state`: missing while it is not known. */
export type Sent = { number: number; url: string; kind: Kind; title: string; at: string; state?: 'open' | 'done' | 'closed' };

/** As on the server (feedback/report.go). */
export const MAX_TITLE = 100, MAX_TEXT = 4000;

const ON_KEY = 'games.feedback.on', SENT_KEY = 'games.feedback.sent';
const read = (key: string): unknown => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } };
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } };

const [feedbackOn, setOn] = createSignal(read(ON_KEY) === true);
/** Whether the server takes feedback. */
export { feedbackOn };

export async function refreshFeedback(): Promise<void> {
  try {
    const res = await fetch('/api/feedback');
    if (!res.ok) return;
    const on = (await res.json())?.enabled === true;
    setOn(on);
    write(ON_KEY, on);
  } catch { /* offline: what was known stays */ }
}
/** Asks the server when the app starts and when the network returns. */
export function watchFeedback() {
  window.addEventListener('online', () => void refreshFeedback());
  // (the server's version goes along: asked now, as a level opened directly shows it nowhere)
  void refreshFeedback().then(() => { if (feedbackOn()) serverVersions(); });
}

const [about, setAbout] = createSignal<About | null>(null);
/** What the open dialog sends along; null: it is closed. */
export { about };
export const feedbackOpen = () => about() !== null;
export const closeFeedback = () => setAbout(null);
/** Opens the dialog. The level is taken as it is now. */
export const openFeedback = (from: From) => setAbout(tell(from));

const size = (w: number, h: number) => `${Math.round(w)} × ${Math.round(h)}`;
const nameOf = (game: string) => game[0].toUpperCase() + game.slice(1);

export function tell(from: From): About {
  const game = from.game ? nameOf(from.game) : '';
  const ratio = window.devicePixelRatio || 1;
  const details: About['details'] = [['Opened from', from.place]];
  if (game) details.push(['Game', game]);
  if (from.level) details.push(['Level', from.level]);
  details.push(
    ['Page', location.pathname + location.hash],
    ['Version', `app ${__APP_VERSION__}, server ${serverVersions()?.current || 'unknown'}`],
    ['Browser', navigator.userAgent],
    ['Language', document.documentElement.lang],
    ['Window', size(innerWidth, innerHeight)],
    ['Screen', size(screen.width, screen.height)],
    ['Pixel density', `${Math.round(ratio * 100) / 100} (about ${size(screen.width * ratio, screen.height * ratio)} pixels)`],
    ['Layout', [from.place === 'Play area' ? playLayout() : layout(), theme(), ...(leftHanded() ? ['left hand'] : [])].join(', ')],
    ['Input', touchScreen() ? 'touch' : 'mouse'],
  );
  return { game, details, state: from.state === undefined ? undefined : JSON.stringify(from.state, (_, v) => (ArrayBuffer.isView(v) ? Array.from(v as Uint8Array) : v)) };
}

export type Answer = { ok: true; url: string } | { ok: false; why: 'offline' | 'much' | 'failed' };

export async function sendFeedback(kind: Kind, title: string, text: string, a: About): Promise<Answer> {
  let res: Response;
  try {
    const { state, ...rest } = a;
    res = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, title, text, ...rest, state: state === undefined ? undefined : JSON.parse(state) }) });
  } catch { return { ok: false, why: 'offline' }; }
  if (!res.ok) return { ok: false, why: res.status === 429 ? 'much' : 'failed' };
  const made = await res.json().catch(() => null);
  const url = linkOf(made?.url);
  // it is posted, whatever the answer looks like: sending it again would post it twice
  if (made && !made.kept && Number.isInteger(made.number)) write(SENT_KEY, [{ number: made.number, url, kind, title: title.trim(), at: new Date().toISOString() }, ...sentHere()].slice(0, 100));
  return { ok: true, url };
}

const linkOf = (url: unknown) => (typeof url === 'string' && url.startsWith('https://') ? url : '');
const readSent = (all: unknown): Sent[] => (Array.isArray(all) ? all : [])
  .filter((s) => Number.isInteger(s?.number) && typeof s.title === 'string')
  .map((s) => ({ number: s.number, url: linkOf(s.url), kind: s.kind === 'change' ? 'change' : 'bug', title: s.title, at: String(s.at ?? '') }));
/** What was sent from this browser without an account. */
export const sentHere = () => readSent(read(SENT_KEY));

const ask = async (url: string) => { try { const res = await fetch(url); return res.ok ? await res.json() : null; } catch { return null; } };

/** What the player sent, from this browser and with their account, newest first, and what has become of it. */
export async function loadSent(): Promise<Sent[]> {
  const mine = signedIn() ? readSent((await ask('/api/feedback/mine'))?.sent) : [];
  const all = [...new Map([...sentHere(), ...mine].map((s) => [s.number, s])).values()].sort((a, b) => b.number - a.number);
  if (!all.length) return all;
  const states = (await ask('/api/feedback/states'))?.states ?? {};
  return all.map((s) => ({ ...s, state: ['open', 'done', 'closed'].includes(states[s.number]) ? states[s.number] : undefined }));
}
