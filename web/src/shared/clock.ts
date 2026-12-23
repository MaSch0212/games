// How far this device's clock is off, by the time the server's answers carry. "Today" is the date where the player is,
// so a clock that is a day off would open the wrong daily challenge and end a streak; a few seconds do not matter.
import { createSignal } from 'solid-js';

const ENOUGH = 90 * 1000; // less than this is the time the answer took, or nothing worth correcting
/** What to add to the device's clock (ms); 0 while it is right, or not known to be wrong. */
const [skew, setSkew] = createSignal(0);
/** Now, corrected. */
export const realNow = () => new Date(Date.now() + skew());

const heard = new Set<() => void>();
/** Calls f whenever the correction changes. */
export function onClockSkew(f: () => void) { heard.add(f); }

const QUARTER = 15 * 60 * 1000;
/** Hands that show the right time under a wrong time zone: off by whole quarters of an hour, 14 hours at most. The date the player reads is right then. */
const wrongZone = (off: number) => Math.abs(off) <= 14 * 60 * 60 * 1000 + ENOUGH && Math.abs(off - Math.round(off / QUARTER) * QUARTER) < ENOUGH;

/** Takes the time from an answer of our server (its Date header). `asked`: when it was asked (Date.now()); an answer that took long, as when a phone put the app to sleep, tells an old time. */
export function noteServerTime(res: Response, asked = Date.now()) {
  const at = Date.parse(res.headers?.get('Date') ?? '');
  if (!Number.isFinite(at) || Math.abs(Date.now() - asked) > ENOUGH) return;
  const off = at - Date.now(), next = wrongZone(off) ? 0 : off;
  if (Math.abs(next - skew()) < 5000) return;
  setSkew(next);
  for (const f of heard) f();
}
