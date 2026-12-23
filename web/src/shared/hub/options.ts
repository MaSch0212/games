// The Options of an Endless mode: how "New level" makes its levels (the difficulty stands outside: tier-range.ts).
// Two ways, each with a choice of its own: 'mix' ("Surprise me") draws a random mix of everything but `off`, 'pick'
// ("Only my pick") nothing but `pick` (none: plain levels). `size` is two stops counted from 0, as RangeBar's.
export type EndlessOptions = { mode: 'mix' | 'pick'; off: string[]; pick: string[]; size?: [number, number]; tilings?: string[] };

let asked = false;
/** From a level: the Endless tab that opens next shows its Options at once. */
export const askForOptions = () => { asked = true; };
/** Whether it was asked to (once). */
export const optionsAsked = () => { const was = asked; asked = false; return was; };

const listOf = (x: unknown, all: string[]) => (Array.isArray(x) ? all.filter((f) => x.includes(f)) : []);

/**
 * Options read from storage or given by a page, as a copy of their own: whatever is missing, broken or unknown is as in
 * `start`. `all`: the game's features; `start.tilings`: all its tilings (at least one stays on); `sizes`: how many it has.
 */
export function optionsOf(x: unknown, all: string[], start: EndlessOptions, sizes = 4): EndlessOptions {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const out: EndlessOptions = {
    mode: o.mode === 'mix' || o.mode === 'pick' ? o.mode : start.mode,
    off: listOf(o.off ?? start.off, all),
    pick: listOf(o.pick ?? start.pick, all),
  };
  if (start.size) {
    const [a, b] = Array.isArray(o.size) && o.size.length === 2 ? o.size : [];
    const fits = Number.isInteger(a) && Number.isInteger(b) && a >= 0 && a <= b && b < sizes;
    out.size = fits ? [a, b] : [...start.size];
  }
  if (start.tilings) {
    const on = listOf(o.tilings, start.tilings);
    out.tilings = on.length ? on : [...start.tilings];
  }
  return out;
}

/** Whether "New level" goes by anything but the start. A pick that waits while the mix is on changes nothing. */
export function changed(o: EndlessOptions, start: EndlessOptions): boolean {
  const list = o.mode === 'mix' ? 'off' : 'pick';
  const same = (a?: unknown[], b?: unknown[]) => JSON.stringify(a) === JSON.stringify(b);
  return o.mode !== start.mode || !same(o[list], start[list]) || !same(o.size, start.size) || !same(o.tilings, start.tilings);
}

/** What the generators are told: `pick`, or `allow` when something is off (left out otherwise: levels as ever). */
export function featuresFrom(o: EndlessOptions, all: string[]): { allow?: string[]; pick?: string[] } {
  if (o.mode === 'pick') return { pick: [...o.pick] };
  return o.off.length ? { allow: all.filter((f) => !o.off.includes(f)) } : {};
}

/** A size within the range: one of the difficulty's `usual` ones (neighbours, smallest first) that lie in it, else the nearest to them. */
export function sizeIn([from, to]: [number, number], usual: number[], random = Math.random): number {
  const fit = usual.filter((s) => s >= from && s <= to);
  return fit.length ? fit[Math.floor(random() * fit.length)] : usual[0] > to ? to : from;
}
