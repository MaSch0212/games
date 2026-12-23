// The highlight of a row of buttons of which one is chosen (a page's tabs, Choice, the filter of a list) slides from the
// last choice to the new one. The highlight is the chosen button's ::before, behind the names of all of them: the sheet
// gives it its look, `inset` and `z-index: -1`, and the row `isolation: isolate`. Nothing is measured or kept while it
// rests, so a row that changes its size or its layout needs nothing.
import { createEffect, on } from 'solid-js';
import { calm } from '../motion';

const MOVE = { duration: 220, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' }; // as long as --ui-t-in

/** `value`: what is chosen; `chosen`: the selector of its button, a child of `box`; `row`: what is offered, where that changes: another row does not slide. */
export function slides(box: () => HTMLElement, value: () => unknown, chosen: string, row?: () => unknown) {
  let lastRow: unknown;
  let last = -1; // its place, not the button: a change may make the buttons anew (better not: a slide ends with its button, so rows use <Index>)
  createEffect(on(value, () => {
    const all = [...box().children] as HTMLElement[];
    const at = all.findIndex((b) => b.matches(chosen));
    const from = all[last], to = all[at];
    const same = lastRow === row?.();
    last = at;
    lastRow = row?.();
    if (!same || !from || !to || from === to || calm() || !to.animate) return;
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    if (!a.width || !b.width) return; // not to be seen
    to.animate([
      { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)`, width: `${a.width}px`, height: `${a.height}px` },
      { transform: 'none', width: `${b.width}px`, height: `${b.height}px` },
    ], { ...MOVE, pseudoElement: '::before' });
    // the names change their colour as it comes and goes
    const off = getComputedStyle(from).color, lit = getComputedStyle(to).color;
    to.animate([{ color: off }, { color: lit }], MOVE);
    from.animate([{ color: lit }, { color: off }], MOVE);
  }));
}
