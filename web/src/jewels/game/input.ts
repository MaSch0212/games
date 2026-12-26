// Playing with the mouse, a finger or the keyboard, in the levels and the modes alike.
// Swapping: drag a jewel towards a neighbour, or tap it and then the neighbour. Turning: tap where four jewels meet; the
// block under the pointer has a frame. Keys: the arrows move the frame; Space or Enter picks a jewel up, the next arrow
// swaps it (or, when turning, turns the block).
import { sfx } from '../../shared/audio';
import type { Move } from '../levels';
import type { createRenderer } from './renderer.js';

export type InputHandlers = {
  renderer: () => ReturnType<typeof createRenderer>;
  /** No moves now (a dialog is open, the game is over). */
  blocked: () => boolean;
  size: { cols: number; rows: number; turn: boolean };
  /** Whether a jewel can be picked up. */
  movable: (i: number) => boolean;
  move: (move: Move) => void;
  /** Keys of the screen itself (undo, restart, tip); true when handled. Asked first. */
  key?: (e: KeyboardEvent) => boolean;
};
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
/** How far a finger goes before a press is a drag, in px. */
const DRAG_PX = 14;
/** How long a gesture that has ended waits for its jewels to come to rest, in ms: a swipe is often over before they have. */
const WAIT_MS = 500;

function forElement(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  return !!el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable || ((e.key === ' ' || e.key === 'Enter') && ['BUTTON', 'A'].includes(el.tagName) && el.matches(':focus-visible')));
}

/** Listens on the canvas and the window; returns what stops listening. */
export function attachInput(canvas: HTMLCanvasElement, h: InputHandlers): () => void {
  const { cols, rows, turn } = h.size;
  // which jewel is picked up is the renderer's to know: a new board (undo, restart) puts it down there
  let cursor = -1, press: { id: number; i: number; x: number; y: number; was: boolean } | null = null;
  /** What the player wants of jewels that are not at rest yet: jewel `late` once it has landed (else the one picked up), and it moved by (dx, dy) or its block turned. */
  let wish: { late: number; way?: [number, number]; turn?: boolean } | null = null, timer = 0;
  const picked = () => h.renderer().selected(), pick = (i: number) => h.renderer().select(i);
  const beside = (i: number, dx: number, dy: number) => { const x = (i % cols) + dx, y = Math.floor(i / cols) + dy; return x < 0 || y < 0 || x >= cols || y >= rows ? -1 : y * cols + x; };
  const near = (a: number, b: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, y]) => beside(a, x!, y!) === b);
  /** Whether these jewels are at rest, while others may be cleared or fall. */
  const still = (...cells: number[]) => cells.every((i) => h.renderer().resting(i));
  const swap = (a: number, b: number) => { pick(-1); if (b >= 0) h.move({ kind: 'swap', a, b }); };

  const block = (i: number) => [i, i + 1, i + cols, i + cols + 1];
  const forget = () => { wish = null; clearTimeout(timer); };
  /** Does what is wished for, as far as the jewels are at rest. */
  const grant = () => {
    if (!wish) return;
    if (h.blocked()) { forget(); return; }
    if (wish.turn) { const at = wish.late; if (still(...block(at))) { forget(); h.move({ kind: 'turn', at }); } return; }
    if (wish.late >= 0) {
      if (!still(wish.late)) return;
      if (!h.movable(wish.late)) { forget(); return; }
      pick(wish.late);
      wish.late = -1;
    }
    const from = picked();
    if (from < 0) { forget(); return; } // it has been cleared
    if (!wish.way) { if (!press) forget(); return; }
    const to = beside(from, ...wish.way);
    if (to >= 0 && !still(from, to)) return;
    forget();
    press = null;
    swap(from, to);
  };
  /** The finger is up: what is still wished for has a moment to come true, else the player hears that it will not. */
  const soon = () => { clearTimeout(timer); if (wish) timer = window.setTimeout(() => { wish = null; pick(-1); sfx('bump'); }, WAIT_MS); };
  h.renderer().onStep(grant);

  const onDown = (e: PointerEvent) => {
    if (h.blocked() || e.button > 0 || (press && e.isPrimary === false)) return; // one finger plays
    forget();
    h.renderer().setCursor(-1);
    cursor = -1;
    const i = h.renderer().cellAt(e.clientX, e.clientY, turn);
    if (i < 0) { pick(-1); return; }
    canvas.setPointerCapture?.(e.pointerId);
    if (!turn && picked() >= 0 && near(picked(), i) && still(picked(), i)) { swap(picked(), i); return; }
    press = { id: e.pointerId, i, x: e.clientX, y: e.clientY, was: picked() === i };
    // tapped as the second of two, but one of them has yet to land
    if (!turn && picked() >= 0 && near(picked(), i) && (still(i) || h.renderer().landing(i))) { wish = { late: -1, way: [(i % cols) - (picked() % cols), Math.floor(i / cols) - Math.floor(picked() / cols)] }; return; }
    if (!turn && !still(i) && h.renderer().landing(i)) wish = { late: i };
    if (turn) h.renderer().setCursor(i); else pick(still(i) && h.movable(i) ? i : -1);
  };
  const onMove = (e: PointerEvent) => {
    if (h.blocked() || (press && press.id !== e.pointerId)) return;
    if (press && e.pointerType === 'mouse' && !e.buttons) press = null; // its end was lost
    if (turn) { if (e.pointerType === 'mouse' || press) h.renderer().setCursor(h.renderer().cellAt(e.clientX, e.clientY, true)); return; }
    // (not press.i: a jewel that is held falls with the others, and stays held)
    if (!press || (picked() < 0 && !wish)) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_PX) return;
    // at once, or when both have come to rest
    wish = { late: wish?.late ?? -1, way: Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)] };
    grant();
  };
  const onUp = (e: PointerEvent) => {
    const was = press;
    if (was?.id !== e.pointerId) return;
    press = null;
    if (h.blocked()) return;
    if (turn) {
      const at = h.renderer().cellAt(e.clientX, e.clientY, true);
      if (e.pointerType !== 'mouse') h.renderer().setCursor(-1);
      if (at >= 0) { wish = { late: at, turn: true }; grant(); soon(); }
    } else if (wish) soon();
    else if (was.was) pick(-1); // a second tap puts it down
  };
  const onCancel = (e: PointerEvent) => { if (press?.id !== e.pointerId) return; press = null; forget(); pick(-1); };
  const onLeave = () => { if (turn && !press) h.renderer().setCursor(-1); };
  const onMenu = (e: Event) => e.preventDefault(); // Ctrl and a click would lose the press
  const onKey = (e: KeyboardEvent) => {
    if (forElement(e) || h.key?.(e) || e.ctrlKey || e.metaKey || e.altKey || h.blocked()) return;
    forget();
    const way = ARROWS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (way) {
      e.preventDefault();
      if (cursor < 0) cursor = Math.floor((rows - 1) / 2) * cols + Math.floor((cols - 1) / 2);
      else {
        const to = beside(cursor, ...way);
        if (to < 0 || (turn && (to % cols === cols - 1 || to >= (rows - 1) * cols))) return;
        if (picked() === cursor && still(cursor, to)) swap(cursor, to);
        cursor = to;
      }
      h.renderer().setCursor(cursor);
    } else if ((e.key === ' ' || e.key === 'Enter') && cursor >= 0) {
      e.preventDefault();
      if (e.repeat) return;
      if (turn) h.move({ kind: 'turn', at: cursor });
      else pick(picked() === cursor || !still(cursor) || !h.movable(cursor) ? -1 : cursor);
    } else if (e.key === 'Escape' && picked() >= 0) pick(-1);
  };
  const on: [string, (e: never) => void][] = [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onCancel], ['pointerleave', onLeave], ['contextmenu', onMenu]];
  for (const [name, f] of on) canvas.addEventListener(name, f as unknown as EventListener);
  window.addEventListener('keydown', onKey);
  return () => {
    forget();
    for (const [name, f] of on) canvas.removeEventListener(name, f as unknown as EventListener);
    window.removeEventListener('keydown', onKey);
  };
}
