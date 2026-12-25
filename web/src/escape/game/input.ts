// Hands on Escape's board: a block is dragged with a finger or the mouse, or chosen (Q, E) and pushed with the arrow keys
// and let go (Enter). What a held block can do is drag.ts; the move that comes out goes to `make`.
import type { Move } from '../core/types';
import { hold, type Hold } from './drag';
import type { Renderer } from './renderer';
import type { Session } from './session';

const DIR: Record<string, number> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 };

export type InputHandlers = {
  session: Session;
  renderer: () => Renderer;
  /** Whether the board takes input now (no dialog over it, not won or lost). */
  free: () => boolean;
  make: (m: Move) => void;
  /** A block that cannot move was taken hold of. */
  refuse: (b: number) => void;
  /** A held block came one cell further, or was taken (`first`). */
  slid: (first: boolean) => void;
  /** Keys that are not for a block. True: used up. */
  key: (e: KeyboardEvent) => boolean;
};

export function attachInput(stage: HTMLElement, h: InputHandlers) {
  let held: Hold | null = null, finger: { id: number; x: number; y: number } | null = null, chosen = -1, last = -1;
  const off: (() => void)[] = [];
  const on = <E extends Event>(target: EventTarget, type: string, fn: (e: E) => void, opts?: AddEventListenerOptions) => { target.addEventListener(type, fn as EventListener, opts); off.push(() => target.removeEventListener(type, fn as EventListener, opts)); };
  const S = () => h.session.state(), B = h.session.B;

  function take(b: number): boolean {
    held = hold(B, S(), b);
    if (!held) { h.refuse(b); return false; }
    last = held.place();
    h.renderer().hold(held);
    stage.dataset.held = '';
    h.slid(true);
    return true;
  }
  const slid = () => { if (held && held.place() !== last) { last = held.place(); h.slid(false); } h.renderer().moved(); };
  /** Ends the hold: the move when there is one, else the block goes back. */
  function end(m: Move | null) {
    held = null; finger = null;
    delete stage.dataset.held;
    if (m) h.make(m); else h.renderer().letGo();
  }
  /** Drops what is held, wherever it is, without a move (undo, restart, a dialog). */
  function cancel() { if (held) end(null); choose(-1); }
  function choose(b: number) { chosen = b; h.renderer().setCursor(b); }

  on<PointerEvent>(stage, 'pointerdown', (e) => {
    if (e.button !== 0 || finger || !h.free()) return;
    if (held) end(held.drop()); // held by the keys
    choose(-1);
    if (!h.free()) return;
    const b = h.renderer().blockAt(e.clientX, e.clientY);
    if (b < 0) return;
    e.preventDefault();
    if (!take(b)) return;
    const [x, y] = h.renderer().cellAt(e.clientX, e.clientY), [bx, by] = held!.at();
    finger = { id: e.pointerId, x: x - bx, y: y - by };
    try { stage.setPointerCapture(e.pointerId); } catch { /* a pointer the browser no longer tracks */ }
  });
  on<PointerEvent>(stage, 'pointermove', (e) => {
    if (!held || !finger || e.pointerId !== finger.id) return;
    const [x, y] = h.renderer().cellAt(e.clientX, e.clientY), m = held.to(x - finger.x, y - finger.y);
    if (m) return end(m);
    slid();
    if (held.knocks()) h.refuse(held.b);
  });
  on<PointerEvent>(stage, 'pointerup', (e) => { if (held && finger?.id === e.pointerId) end(held.drop()); });
  on<PointerEvent>(stage, 'pointercancel', (e) => { if (held && finger?.id === e.pointerId) end(null); });
  // without this the browser takes a fast drag for a scroll, and the next tap only stops it
  on<TouchEvent>(stage, 'touchmove', (e) => { if (finger && e.cancelable) e.preventDefault(); }, { passive: false });
  on(window, 'blur', () => { if (finger) end(null); });

  /** The next block in reading order that can move. */
  function next(step: number) {
    const all = [...B.blocks.keys()].filter((b) => S().pos[b]! >= 0 && hold(B, S(), b)).sort((a, b) => S().pos[a]! - S().pos[b]!);
    if (!all.length) return;
    const i = all.indexOf(chosen);
    choose(all[i < 0 ? (step > 0 ? 0 : all.length - 1) : (i + step + all.length) % all.length]!);
    h.slid(true);
  }
  on<KeyboardEvent>(window, 'keydown', (e) => {
    if (h.key(e) || !h.free() || finger || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, dir = DIR[k];
    if (k === 'q' || k === 'e' || (dir !== undefined && chosen < 0)) {
      e.preventDefault();
      if (held) end(held.drop());
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); // so Enter is for the block, not for the button pressed last
      if (h.free()) next(k === 'q' ? -1 : 1);
    } else if (dir !== undefined) {
      e.preventDefault();
      if (!held && !take(chosen)) return;
      const r = held!.step(dir);
      if (r === 'blocked') h.refuse(held!.atExit(dir) ? held!.b : -1); else if (r === 'step') slid(); else { choose(-1); end(r); }
    } else if ((k === 'Enter' || k === ' ') && held) { e.preventDefault(); end(held.drop()); }
    else if (k === 'Escape' && (held || chosen >= 0)) { e.preventDefault(); cancel(); }
  });
  return { cancel, release: () => { for (const f of off) f(); } };
}
