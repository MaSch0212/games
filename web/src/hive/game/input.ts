// Pointer input on Hive's board, as a small state machine (no DOM: tested in input.test.ts) and the listeners that feed
// it. A tap is a press let go quickly without moving; it opens a cap (the button or the touch mode says how). A press
// held still shows a hint (a radius count's reach, a line clue's stretch) until let go. A drag pans; two fingers pinch
// and pan; the wheel zooms. None of these ever opens a cap.

import { APART, PLAIN, TOGETHER } from '../core/rules.js';

/** What the renderer's hitAt finds under a press. */
export type Hit = { kind: 'cell' | 'radius' | 'open'; c: number } | { kind: 'line' | 'patch'; i: number } | { kind: 'tipArrow' | 'sign' } | null;

/**
 * The clue under a press, as the renderer names its hint ('c<cell>', 'r<cell>', 'l<line>', 'p<patch>', 't' the honey sign), or null. Every
 * clue lights the cells it counts: a number beside the comb, a patch, a honey count, and a number on an open cell too
 * (on octagons and blocks, which cells touch is the hard part). An open cell without a number ("?", or honey) has
 * nothing to light.
 */
export function hintKeyOf(board: { honey: ArrayLike<number>; mark: ArrayLike<number> }, h: Hit): string | null {
  if (!h || h.kind === 'tipArrow' || h.kind === 'cell') return null;
  if (h.kind === 'sign') return 't';
  if (h.kind === 'open') return !board.honey[h.c] && [PLAIN, TOGETHER, APART].includes(board.mark[h.c]) ? 'c' + h.c : null;
  return h.kind === 'line' ? 'l' + h.i : h.kind === 'patch' ? 'p' + h.i : h.kind === 'radius' ? 'r' + h.c : null;
}

export type GestureHandlers = {
  tap: (x: number, y: number, button: number, type: string) => void;
  pan: (dx: number, dy: number) => void;
  /** two fingers: zoom by f around (x, y) */
  pinch: (x: number, y: number, f: number) => void;
  holdStart: (x: number, y: number) => void;
  holdEnd: () => void;
};

/**
 * Moved further than this (CSS pixels) while pressed: the board moves, no cell opens. A hand slips a little in a quick
 * click; a finger, broad and on glass, more.
 */
export const SLOP = { mouse: 12, touch: 20 };
const slop = (type: string) => (type === 'mouse' ? SLOP.mouse : SLOP.touch);
/** Held this long (ms): a hint, no tap. */
export const HOLD_MS = 420;

export function createGestures(h: GestureHandlers) {
  const pts = new Map<number, { x: number; y: number; x0: number; y0: number; t0: number; button: number; type: string }>();
  let mode: 'none' | 'press' | 'pan' | 'hold' | 'pinch' = 'none';
  let pinchD = 0;
  const two = () => { const [a, b] = [...pts.values()]; return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
  return {
    down(id: number, x: number, y: number, button: number, t: number, type: string) {
      pts.set(id, { x, y, x0: x, y0: y, t0: t, button, type });
      if (pts.size === 1) mode = button < 0 ? 'pan' : 'press'; // button -1: a pan from the start (middle button, Shift)
      else if (pts.size === 2) { if (mode === 'hold') h.holdEnd(); mode = 'pinch'; pinchD = two().d; }
    },
    move(id: number, x: number, y: number, _t: number) {
      const p = pts.get(id);
      if (!p) return;
      if (mode === 'pinch' && pts.size === 2) {
        const before = two();
        p.x = x; p.y = y;
        const after = two();
        h.pan(after.cx - before.cx, after.cy - before.cy);
        if (pinchD > 0 && after.d > 0) h.pinch(after.cx, after.cy, after.d / pinchD);
        pinchD = after.d;
        return;
      }
      const dx = x - p.x, dy = y - p.y;
      p.x = x; p.y = y;
      if (mode === 'press' && Math.hypot(x - p.x0, y - p.y0) > slop(p.type)) { mode = 'pan'; h.pan(x - p.x0, y - p.y0); return; }
      if (mode === 'pan') h.pan(dx, dy);
    },
    /** Time passes (the caller ticks while a press is down): a press held still turns into a hint. */
    tick(t: number) {
      if (mode !== 'press' || pts.size !== 1) return;
      const p = [...pts.values()][0];
      if (t - p.t0 >= HOLD_MS) { mode = 'hold'; h.holdStart(p.x0, p.y0); }
    },
    up(id: number, x: number, y: number, t: number) {
      const p = pts.get(id);
      if (!p) return;
      pts.delete(id);
      if (mode === 'press' && pts.size === 0) {
        if (t - p.t0 >= HOLD_MS) { h.holdStart(p.x0, p.y0); h.holdEnd(); } // held without ticks: a hint flashed
        else if (Math.hypot(x - p.x0, y - p.y0) <= slop(p.type)) h.tap(p.x0, p.y0, p.button, p.type);
      }
      if (mode === 'hold') h.holdEnd();
      if (pts.size === 0) mode = 'none';
      else if (mode === 'pinch') mode = 'pan'; // one finger left: it pans, it never taps
    },
    cancel(id: number) {
      pts.delete(id);
      if (mode === 'hold') h.holdEnd();
      if (pts.size === 0) mode = 'none';
    },
    get pressing() { return mode === 'press'; },
  };
}

export type BoardInput = GestureHandlers & {
  /** the wheel: zoom by f around (x, y) */
  wheel: (x: number, y: number, f: number) => void;
  key?: (e: KeyboardEvent) => void;
};

/**
 * What a press says: 0 honey (a left click, a finger), 2 empty (a right click, or Ctrl+click as a Mac's right click),
 * -1 a pan from the start (the middle button, or Shift), null nothing (the back and forward buttons).
 */
export function mouseButton(e: Pick<PointerEvent, 'pointerType' | 'button' | 'shiftKey' | 'ctrlKey'>): number | null {
  if (e.pointerType !== 'mouse') return 0;
  if (e.button === 1 || e.shiftKey) return -1;
  if (e.button > 2) return null;
  return e.button === 0 && e.ctrlKey ? 2 : e.button;
}

const OWN_KEYS = new Set([' ', 'p', 'P', 'Escape', 'r', 'R', 't', 'T', 'c', 'C', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'h', 'H', 'e', 'E']);
const FIELDS = new Set(['INPUT', 'TEXTAREA', 'SELECT']), PRESSED = new Set(['BUTTON', 'A']);
/** Whether the game may take a key: one of its own, with no modifier, not in a field (a focused button keeps Space), no dialog of the app open. */
export function gameKey(e: Pick<KeyboardEvent, 'key' | 'target' | 'ctrlKey' | 'metaKey' | 'altKey'>, dialogOpen: () => boolean): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey || !OWN_KEYS.has(e.key)) return false;
  const t = e.target as HTMLElement | null;
  if (t && (FIELDS.has(t.tagName) || t.isContentEditable || (e.key === ' ' && PRESSED.has(t.tagName)))) return false;
  return !dialogOpen();
}

/** Listens on the canvas (and the window for keys); returns what stops listening. */
export function attachInput(canvas: HTMLCanvasElement, h: BoardInput): () => void {
  const g = createGestures(h);
  let ticker = 0;
  const startTick = () => { clearInterval(ticker); ticker = window.setInterval(() => { g.tick(performance.now()); if (!g.pressing) clearInterval(ticker); }, 60); };
  const rel = (e: PointerEvent | WheelEvent) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button === 1) e.preventDefault();
    const button = mouseButton(e);
    if (button === null) return;
    const [x, y] = rel(e);
    try { canvas.setPointerCapture?.(e.pointerId); } catch { /* a pointer the browser no longer tracks */ }
    g.down(e.pointerId, x, y, button, performance.now(), e.pointerType);
    startTick();
  };
  const onMove = (e: PointerEvent) => { const [x, y] = rel(e); g.move(e.pointerId, x, y, performance.now()); };
  const onUp = (e: PointerEvent) => { const [x, y] = rel(e); g.up(e.pointerId, x, y, performance.now()); };
  const onCancel = (e: PointerEvent) => g.cancel(e.pointerId);
  const onMenu = (e: Event) => e.preventDefault(); // the right button says "empty"
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const [x, y] = rel(e);
    const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    h.wheel(x, y, Math.exp(-d * 0.0015));
  };
  const onKey = (e: KeyboardEvent) => h.key?.(e);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('contextmenu', onMenu);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKey);
  return () => {
    clearInterval(ticker);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onCancel);
    canvas.removeEventListener('contextmenu', onMenu);
    canvas.removeEventListener('wheel', onWheel);
    window.removeEventListener('keydown', onKey);
  };
}
