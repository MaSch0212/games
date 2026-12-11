// Testing mode, for trying levels on a locally served app: every campaign level is open and tips are unlimited on every
// level. Switched on with ?test (off with ?test=0), remembered on the device, and honoured only on this computer
// (localhost) or the Vite dev server, so the public site never offers it.
import { createSignal } from 'solid-js';

const KEY = 'games.sokoban.testing';

/** Served from this computer, or by `pnpm dev`. */
export function localApp(host = typeof location === 'undefined' ? '' : location.hostname) {
  return import.meta.env.DEV || host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1' || host === '[::1]' || host === '::1';
}

function read(): boolean {
  if (!localApp()) return false;
  try {
    const q = new URLSearchParams(location.search).get('test');
    if (q !== null) {
      const on = q !== '0' && q !== 'false' && q !== 'off';
      if (on) localStorage.setItem(KEY, '1');
      else localStorage.removeItem(KEY);
      return on;
    }
    return localStorage.getItem(KEY) === '1';
  } catch { return false; }
}

const [on, setOn] = createSignal(read());

export const testing = on;
export function setTesting(value: boolean) {
  if (value && !localApp()) return;
  setOn(value);
  try {
    if (value) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch { /* storage unavailable */ }
}
