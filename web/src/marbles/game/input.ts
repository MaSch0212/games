// Hands on Marbles' board: a tap on a box opens it; with the keys a free box is chosen (arrow keys, or Q and E) and opened with Enter.
// A tap on the cat makes it hiss; stroked (a finger or the held mouse button drawn over it) it purrs.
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
  /** The cat was tapped; stroked (called again and again while it is, `first`: it begins). */
  hiss: () => void;
  pet: (first: boolean) => void;
  /** The lanes with the trays were tapped. */
  trays: () => void;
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

/** How far a pointer has to go over the cat until it counts as stroking, and up to where it is still a tap; in cells. */
const STROKE = 0.5, TAP = 0.2;
/** A hand on the cat, from pointer down to up. Points are in cells; null: off the cat, where the way does not count. */
export function createStroke(at: [number, number]) {
  let last: [number, number] | null = at, far = 0;
  return {
    /** Whether it is being stroked by this move. */
    move(p: [number, number] | null): boolean {
      const by = p && last ? Math.hypot(p[0] - last[0], p[1] - last[1]) : 0;
      last = p;
      far += by;
      return by > 0 && far >= STROKE;
    },
    tapped: () => far <= TAP,
  };
}

export function attachInput(stage: HTMLElement, h: InputHandlers) {
  let chosen = -1;
  const off: (() => void)[] = [];
  const on = <E extends Event>(target: EventTarget, type: string, fn: (e: E) => void) => { target.addEventListener(type, fn as EventListener); off.push(() => target.removeEventListener(type, fn as EventListener)); };
  const free = () => openable(h.session.B, h.session.state());
  const choose = (b: number) => { chosen = b; h.renderer().setCursor(b); };
  const cancel = () => choose(-1);

  let hand: { id: number; stroke: ReturnType<typeof createStroke>; purrs: boolean } | null = null;
  const letGo = () => { hand = null; stage.style.cursor = ''; };

  on<PointerEvent>(stage, 'pointerdown', (e) => {
    if (e.button !== 0 || !h.free() || hand) return;
    const cat = h.renderer().onCat(e.clientX, e.clientY);
    if (cat) {
      e.preventDefault();
      choose(-1);
      hand = { id: e.pointerId, stroke: createStroke(cat), purrs: false };
      stage.setPointerCapture?.(e.pointerId); // the hand may leave the board and come back
      return;
    }
    const cell = h.renderer().cellAt(e.clientX, e.clientY);
    if (cell < 0) { if (h.renderer().onTrays(e.clientX, e.clientY)) { e.preventDefault(); choose(-1); h.trays(); } return; }
    e.preventDefault();
    choose(-1);
    const o = free().find((x) => x.cell === cell);
    if (o) h.open(o.box); else h.refuse(cell);
  });
  on<PointerEvent>(stage, 'pointerup', (e) => { if (hand?.id !== e.pointerId) return; const tapped = hand.stroke.tapped(); letGo(); if (tapped && h.free()) h.hiss(); });
  on<PointerEvent>(stage, 'pointercancel', (e) => { if (hand?.id === e.pointerId) letGo(); });
  on<PointerEvent>(stage, 'pointermove', (e) => {
    if (hand) {
      if (hand.id !== e.pointerId) return;
      if (!h.free()) { letGo(); return; }
      if (hand.stroke.move(h.renderer().onCat(e.clientX, e.clientY))) { h.pet(!hand.purrs); hand.purrs = true; stage.style.cursor = 'grabbing'; }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    if (h.free() && h.renderer().onCat(e.clientX, e.clientY)) { stage.style.cursor = 'grab'; return; }
    const c = h.free() ? h.renderer().cellAt(e.clientX, e.clientY) : -1; stage.style.cursor = (c >= 0 ? free().some((x) => x.cell === c) : h.free() && h.renderer().onTrays(e.clientX, e.clientY)) ? 'pointer' : '';
  });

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
