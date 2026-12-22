// Syncs a game's saved progress with the signed-in account: sends this device's progress, takes in the merged result.
// Merging keeps the best of both sides, so sending everything every time is safe and needs no bookkeeping. Every game
// with levels does this (docs/game-frame.md), each at its own address: /api/progress for Crates, /api/<game>/progress.
import { createEffect, createRoot, on } from 'solid-js';
import { refreshAccount, setSync, signedIn, signedOutElsewhere } from './account';
import { synced } from './synced';

/** What a game's save offers for syncing. */
export type Syncable = {
  /** The progress as the server takes it. */
  snapshot(): unknown;
  /** Takes in the merged progress; tells whether anything changed. */
  absorb(other: never): boolean;
  /** Calls f after every change made on this device. */
  onChange(f: () => void): unknown;
};

const DELAY = 1500; // a few wins in a row go out as one sync

export function createSync(save: Syncable, url = '/api/progress') {
  let running: Promise<void> | null = null;
  let again = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function run() {
    do {
      again = false;
      if (!signedIn()) return;
      setSync({ status: 'syncing' });
      let res: Response;
      try {
        res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(save.snapshot()) });
      } catch {
        setSync({ status: 'offline' });
        return;
      }
      if (res.status === 401) {
        signedOutElsewhere();
        setSync({ status: 'idle' });
        void refreshAccount();
        return;
      }
      if (!res.ok) {
        setSync({ status: 'error' });
        return;
      }
      try {
        if (save.absorb((await res.json()) as never)) synced();
      } catch {
        setSync({ status: 'error' });
        return;
      }
      setSync({ status: 'ok', at: Date.now() });
    } while (again);
  }

  /** Syncs now; a change during a sync is sent right after it. */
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

/** Syncs on sign-in, after changes, when the network returns and when the app comes to the front. */
export function watchSync(save: Syncable, sync: ReturnType<typeof createSync>) {
  createRoot(() => createEffect(on(signedIn, (on) => { if (on) void sync.now(); })));
  save.onChange(sync.soon);
  window.addEventListener('online', () => void sync.now());
  // coming back: fetch what other devices did; leaving: the app may be closed now, so send what is waiting
  document.addEventListener('visibilitychange', () => void sync.now());
}
