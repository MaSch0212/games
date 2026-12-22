// Signing in, to sync progress across devices. Optional: the app works the same without it. When the server has no
// sign-in provider set up, nothing of it is shown. What the server last said is kept on the device, so the app knows
// it offline too.
import { createSignal } from 'solid-js';
import { forgetPlayTime } from './playtime';

/** 'dev': the test sign-in of a local development server (server -dev), which asks no provider. */
export const PROVIDERS = ['google', 'microsoft', 'apple', 'github', 'dev'] as const;
export type Provider = (typeof PROVIDERS)[number];
export type Identity = { provider: Provider; name: string; email: string };
/** The name shown in the leaderboard; never the sign-in account's name. skipped: the player wants none. */
export type Profile = { username: string | null; skipped: boolean; admin?: boolean };
export type SyncState = { status: 'idle' | 'syncing' | 'ok' | 'offline' | 'error'; at?: number };

const PROVIDERS_KEY = 'games.account.providers';
const ACCOUNT_KEY = 'games.account';
const CHOICE_KEY = 'games.account.choice'; // 'skip' or 'signed-in': the player decided, do not ask again
const SYNC_KEY = 'games.account.synced';
const PROFILE_KEY = 'games.account.profile'; // what the server last said of the username; null: not known yet

function load<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null');
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function store(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage unavailable */ }
}

const known = (p: unknown): p is Provider => PROVIDERS.includes(p as Provider);

const [providers, setProviders] = createSignal<Provider[]>(load<unknown[]>(PROVIDERS_KEY, []).filter(known));
const [identities, setIdentities] = createSignal<Identity[] | null>(load<Identity[] | null>(ACCOUNT_KEY, null));
const [choice, setChoice] = createSignal<string | null>(load<string | null>(CHOICE_KEY, null));
const [sync, setSyncSignal] = createSignal<SyncState>({ status: 'idle', at: load<number | undefined>(SYNC_KEY, undefined) });
const [profile, setProfileSignal] = createSignal<Profile | null>(load<Profile | null>(PROFILE_KEY, null));

/** Reads the state again from storage (after a test cleared it). */
export function reloadAccount() {
  setProviders(load<unknown[]>(PROVIDERS_KEY, []).filter(known));
  setIdentities(load<Identity[] | null>(ACCOUNT_KEY, null));
  setChoice(load<string | null>(CHOICE_KEY, null));
  setSyncSignal({ status: 'idle', at: load<number | undefined>(SYNC_KEY, undefined) });
  setProfileSignal(load<Profile | null>(PROFILE_KEY, null));
  setChecked(load<unknown>(PROVIDERS_KEY, null) != null);
}

/** The providers the server offers, in display order. Empty: sign-in is off. */
export { providers, identities, sync, profile };
export const signInEnabled = () => providers().length > 0;
// whether the server was asked once (or an earlier visit knows its providers): before, a first start cannot tell yet
// whether it will ask to sign in
const [checked, setChecked] = createSignal(load<unknown>(PROVIDERS_KEY, null) != null);
/** Whether it is known yet if signing in is offered (and, signed in, the profile). */
export const accountChecked = checked;
export const signedIn = () => signInEnabled() && identities() != null;
/** Whether to offer signing in when the app starts: only until the player decided either way. */
export const shouldAsk = () => signInEnabled() && !signedIn() && choice() == null;
/** Whether to ask a signed-in player for a username: only until they chose one or said they want none. */
export const shouldAskUsername = () => {
  const p = profile();
  return signedIn() && p != null && !p.username && !p.skipped;
};
export const username = () => (signedIn() ? profile()?.username ?? null : null);
/** Whether the player may see the statistics page (the server decides; this only shows the way there). */
export const isAdmin = () => signedIn() && profile()?.admin === true;

function setAccount(ids: Identity[] | null) {
  setIdentities(ids);
  store(ACCOUNT_KEY, ids);
  if (ids) remember('signed-in');
  else setProfile(null);
}

function setProfile(p: Profile | null) {
  setProfileSignal(p);
  store(PROFILE_KEY, p);
}

const readProfile = (body: { username?: unknown; usernameSkipped?: unknown; admin?: unknown }): Profile => ({
  username: typeof body?.username === 'string' && body.username ? body.username : null,
  skipped: body?.usernameSkipped === true,
  ...(body?.admin === true ? { admin: true } : {}),
});

function remember(c: string) {
  setChoice(c);
  store(CHOICE_KEY, c);
}

/** The player chose to play without an account. They can still sign in from the settings. */
export const playWithoutSignIn = () => remember('skip');

export function setSync(s: SyncState) {
  setSyncSignal(s);
  if (s.status === 'ok') store(SYNC_KEY, s.at);
}

/** Where a sign-in button goes. The server comes back to returnTo (default: this page). */
export function signInHref(provider: Provider, opts: { link?: boolean; returnTo?: string } = {}) {
  const back = opts.returnTo ?? location.pathname + location.search + location.hash;
  return `/api/auth/${provider}/login?return=${encodeURIComponent(back)}${opts.link ? '&link=1' : ''}`;
}

/** Asks the server which providers it offers and who is signed in. Without a network, what was known stays. */
export async function refreshAccount(): Promise<void> {
  try { await refresh(); } finally { setChecked(true); }
}
async function refresh(): Promise<void> {
  let offered: Provider[];
  try {
    const res = await fetch('/api/auth/providers', { cache: 'no-store' });
    if (!res.ok) return;
    const body = await res.json();
    if (!Array.isArray(body?.providers)) return;
    offered = body.providers.filter(known);
  } catch {
    return;
  }
  setProviders(offered);
  store(PROVIDERS_KEY, offered);
  if (!offered.length) return;
  try {
    const res = await fetch('/api/account', { cache: 'no-store' });
    if (res.status === 401) setAccount(null);
    else if (res.ok) {
      const body = await res.json();
      if (Array.isArray(body?.identities)) {
        setAccount(body.identities.filter((i: Identity) => known(i?.provider)));
        const remote = readProfile(body);
        // a "no thanks" given offline is still to be told
        if (profile()?.skipped && !remote.username && !remote.skipped) void skipUsername();
        else setProfile(remote);
      }
    }
  } catch { /* offline: keep what we know */ }
}

/** The session ended elsewhere (signed out on the server, account deleted). */
export function signedOutElsewhere() {
  setAccount(null);
}

async function post(path: string, body: unknown = {}): Promise<Response> {
  return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

/** Signs this device out. Its progress stays on it. */
export async function signOut(): Promise<boolean> {
  try {
    if (!(await post('/api/account/logout')).ok) return false;
  } catch {
    return false;
  }
  setAccount(null);
  setSync({ status: 'idle' });
  store(SYNC_KEY, null);
  return true;
}

export type UsernameResult = 'ok' | 'taken' | 'invalid' | 'failed';

/** A username is 3 to 20 letters, digits, spaces, dots, dashes or underscores, starting with a letter or digit. */
export const USERNAME = /^[\p{L}\p{Nd}][\p{L}\p{Nd} ._-]{2,19}$/u;
export const cleanUsername = (s: string) => s.trim().replace(/\s+/g, ' ');

/** Sets the name shown in the leaderboard; an empty one takes the player off it. */
export async function saveUsername(name: string): Promise<UsernameResult> {
  const clean = cleanUsername(name);
  if (clean && !USERNAME.test(clean)) return 'invalid';
  let res: Response;
  try {
    res = await post('/api/account/username', { username: clean });
  } catch {
    return 'failed';
  }
  if (res.status === 409) return 'taken';
  if (res.status === 400) return 'invalid';
  if (!res.ok) return 'failed';
  try {
    setProfile(readProfile(await res.json()));
  } catch {
    return 'failed';
  }
  return 'ok';
}

/** The player wants no username: they stay off the leaderboard and are not asked again. Settings can still set one. */
export async function skipUsername(): Promise<void> {
  setProfile({ ...profile(), username: null, skipped: true });
  try {
    const res = await post('/api/account/username', { username: '', skip: true });
    if (res.ok) setProfile(readProfile(await res.json()));
  } catch { /* offline: remembered here, and told the server with the next look at the account */ }
}

/** Removes a linked sign-in account; the last one stays. */
export async function unlink(provider: Provider): Promise<boolean> {
  try {
    if (!(await post('/api/account/unlink', { provider })).ok) return false;
  } catch {
    return false;
  }
  setAccount((identities() ?? []).filter((i) => i.provider !== provider));
  return true;
}

/** Deletes the account and its synced progress on the server. This device keeps its own progress. */
export async function deleteAccount(): Promise<boolean> {
  try {
    if (!(await post('/api/account/delete')).ok) return false;
  } catch {
    return false;
  }
  setAccount(null);
  setSync({ status: 'idle' });
  store(SYNC_KEY, null);
  forgetPlayTime(); // or the next account here would take its time over
  return true;
}

/** Checks now, when the network returns and when the app comes to the front. */
export function watchAccount() {
  window.addEventListener('online', () => void refreshAccount());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void refreshAccount(); });
  void refreshAccount();
}
