// Syncs the saved progress with the signed-in account: sends this device's progress, takes in the merged result.
// Merging keeps the best of both sides, so sending everything every time is safe and needs no bookkeeping.
import { createEffect, createRoot, on } from 'solid-js';
import { refreshAccount, setSync, signedIn, signedOutElsewhere } from '../../shared/account';
import { save as defaultSave, type Save } from './save';

const DELAY = 1500; // a few wins in a row go out as one sync

export function createSync(save: Save = defaultSave) {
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
        res = await fetch('/api/progress', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(save.snapshot()) });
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
        save.absorb(await res.json());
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

export const sync = createSync();

/** Syncs on sign-in, after changes, when the network returns and when the app comes to the front. */
export function watchSync() {
  createRoot(() => createEffect(on(signedIn, (on) => { if (on) void sync.now(); })));
  defaultSave.onChange(sync.soon);
  window.addEventListener('online', () => void sync.now());
  // coming back: fetch what other devices did; leaving: the app may be closed now, so send what is waiting
  document.addEventListener('visibilitychange', () => void sync.now());
}
