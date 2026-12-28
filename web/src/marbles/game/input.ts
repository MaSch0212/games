// Hands on Marbles' board: a tap on a box opens it; with the keys a free box is chosen (arrow keys, or Q and E) and opened with Enter.
import { openable } from '../core/play.js';
import type { Tap } from '../core/types';
import type { Renderer } from './renderer';
import type { Session } from './session';

const DIR: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0], w: [0, -1], d: [1, 0], s: [0, 1], a: [-1, 0] };

export type InputHandlers = {
  session: Session;
  renderer: () => Renderer;
  /** Whether the board takes input now (no dialog over it, not won or lost). */
  free: () => boolean;
  open: (b: Tap) => void;
  /** Something that cannot be opened now was tapped, in this cell. */
  refuse: (cell: number) => void;
  /** Another box was chosen with the keys. */
  chose: () => void;
  /** Keys that are not for a box. True: used up. */
  key: (e: KeyboardEvent) => boolean;
};

/** The free box nearest to `from` in a direction: what lies straight ahead before what is off to the side. */
export function nextIn(cells: number[], from: number, W: number, [dx, dy]: [number, number]): number {
  let best = -1, least = Infinity;
  for (const c of cells) {
    const x = (c % W) - (from % W), y = Math.floor(c / W) - Math.floor(from / W), along = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx);
    if (along > 0 && along + 2.5 * off < least) { least = along + 2.5 * off; best = c; }
  }
  return best;
}

export function attachInput(stage: HTMLElement, h: InputHandlers) {
  let chosen = -1;
  const off: (() => void)[] = [];
  const on = <E extends Event>(target: EventTarget, type: string, fn: (e: E) => void) => { target.addEventListener(type, fn as EventListener); off.push(() => target.removeEventListener(type, fn as EventListener)); };
  const free = () => openable(h.session.B, h.session.state());
  const choose = (b: number) => { chosen = b; h.renderer().setCursor(b); };
  const cancel = () => choose(-1);

  on<PointerEvent>(stage, 'pointerdown', (e) => {
    if (e.button !== 0 || !h.free()) return;
    const cell = h.renderer().cellAt(e.clientX, e.clientY);
    if (cell < 0) return;
    e.preventDefault();
    choose(-1);
    const o = free().find((x) => x.cell === cell);
    if (o) h.open(o.box); else h.refuse(cell);
  });
  on<PointerEvent>(stage, 'pointermove', (e) => { if (e.pointerType === 'mouse') { const c = h.free() ? h.renderer().cellAt(e.clientX, e.clientY) : -1; stage.style.cursor = c >= 0 && free().some((x) => x.cell === c) ? 'pointer' : ''; } });

  /** The free boxes from the bottom row up, left to right. */
  function step(by: number) {
    const all = free().sort((a, b) => b.cell - a.cell);
    if (!all.length) return;
    const i = all.findIndex((x) => x.box === chosen);
    choose(all[i < 0 ? 0 : (i + by + all.length) % all.length]!.box);
    h.chose();
  }
  on<KeyboardEvent>(window, 'keydown', (e) => {
    if (h.key(e) || !h.free() || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, dir = DIR[k];
    if (dir || k === 'q' || k === 'e') {
      e.preventDefault();
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); // so Enter is for the box, not for the button pressed last
      const all = free(), now = all.find((x) => x.box === chosen);
      if (!now || !dir) { step(k === 'q' ? 1 : -1); return; }
      const c = nextIn(all.map((x) => x.cell), now.cell, h.session.B.W, dir);
      if (c >= 0) { choose(all.find((x) => x.cell === c)!.box); h.chose(); }
    } else if ((k === 'Enter' || k === ' ') && chosen >= 0) {
      e.preventDefault();
      const b = chosen, was = free().find((x) => x.box === b)?.cell ?? 0;
      choose(-1);
      h.open(b);
      if (!h.free()) return; // on to the nearest one that is free now
      const near = free().sort((x, y) => Math.abs((x.cell % h.session.B.W) - (was % h.session.B.W)) + Math.abs(x.cell - was) / h.session.B.W - Math.abs((y.cell % h.session.B.W) - (was % h.session.B.W)) - Math.abs(y.cell - was) / h.session.B.W)[0];
      if (near) choose(near.box);
    } else if (k === 'Escape' && chosen >= 0) { e.preventDefault(); cancel(); }
  });
  return { cancel, release: () => { for (const f of off) f(); } };
}
