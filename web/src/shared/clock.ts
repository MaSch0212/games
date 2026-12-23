// How far this device's clock is off, by the time the server's answers carry. "Today" is the date where the player is,
// so a clock that is a day off would open the wrong daily challenge and end a streak; a few seconds do not matter.
import { createSignal } from 'solid-js';

const ENOUGH = 90 * 1000; // less than this is the time the answer took, or nothing worth correcting
const [skew, setSkew] = createSignal(0);
/** What to add to the device's clock (ms); 0 while it is right, or not known to be wrong. */
export const clockSkew = skew;
/** Now, corrected. */
export const realNow = () => new Date(Date.now() + skew());

const heard = new Set<() => void>();
/** Calls f whenever the correction changes. */
export function onClockSkew(f: () => void) { heard.add(f); }

/** Takes the time from an answer of our server (its Date header). */
export function noteServerTime(res: Response) {
  const at = Date.parse(res.headers?.get('Date') ?? '');
  if (!Number.isFinite(at)) return;
  const off = at - Date.now(), next = Math.abs(off) < ENOUGH ? 0 : off;
  if (Math.abs(next - skew()) < 5000) return;
  setSkew(next);
  for (const f of heard) f();
}
