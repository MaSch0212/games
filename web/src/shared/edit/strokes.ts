// The pointer on an editor's board. One finger, the pen or the left button draws; two fingers zoom and move and never
// draw; the right button and a pen's eraser erase; the middle button moves; the wheel zooms, or moves where there is no
// zoom. A palm beside the pen does nothing.
import { batch } from 'solid-js';

export type Press = {
  /** px from the board's upper left corner */
  x: number; y: number;
  /** the right button, or the pen turned round */
  erase: boolean;
  type: 'touch' | 'pen' | 'mouse';
};

export type StrokeOptions = {
  /**
   * A press on the board. 'draw': `move` and `up` follow. 'move': it moves the board (a wall, a place without a cell).
   * 'tap': a drag moves the board, a tap calls `tap` (Hive's empty space). null: nothing.
   */
  down: (p: Press) => 'draw' | 'move' | 'tap' | null;
  /** also for places the pointer passed between two events: a fast drag leaves no gaps, whatever shape the cells have */
  move: (p: Press) => void;
  /** the stroke is over: a step for undo */
  up: (p: Press) => void;
  /** it was none after all (a second finger came, the system took the pointer): take back what it drew */
  cancel: () => void;
  tap?: (p: Press) => void;
  /** missing: the board stays where it is */
  pan?: (dx: number, dy: number) => void;
  /** `factor` around the point */
  zoom?: (x: number, y: number, factor: number) => void;
  /** the mouse or the pen over the board without a button; null: it left */
  hover?: (at: { x: number; y: number } | null) => void;
};

const FAR = 8; // px: a press that moved this far is a drag
const APART = 6; // px between two places of a stroke: less than the smallest cell is wide
const ERASER = 32, RIGHT = 2; // PointerEvent.buttons

/** Listens on `el` until the function it returns is called. `el` needs `touch-action: none`. */
export function strokes(el: HTMLElement, o: StrokeOptions): () => void {
  type At = { x: number; y: number };
  const local = (e: MouseEvent): At => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const fingers = new Map<number, At>();
  /** what one pointer does; 'none': it waits for its end (a palm beside the pen, one finger left after two) */
  let one: { id: number; does: 'draw' | 'move' | 'tap'; from: At; last: At; press: Press } | null = null;
  let two: { d: number; x: number; y: number } | null = null;

  const pair = () => {
    const [a, b] = [...fingers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const drop = () => { const was = one; one = null; if (was?.does === 'draw') o.cancel(); };
  const typeOf = (e: PointerEvent): Press['type'] => (e.pointerType === 'touch' || e.pointerType === 'pen' ? e.pointerType : 'mouse');

  const down = (e: PointerEvent) => {
    if (e.button > 2 && !(e.buttons & ERASER)) return;
    const type = typeOf(e), at = local(e);
    if (type === 'touch') {
      if (one && one.press.type !== 'touch') return; // the hand that holds the pen
      fingers.set(e.pointerId, at);
    }
    e.preventDefault();
    try { el.setPointerCapture?.(e.pointerId); } catch { /* a pointer the browser no longer tracks */ }
    if (type === 'touch' && fingers.size > 1) {
      drop();
      two = fingers.size === 2 ? pair() : null; // a third finger: nothing until it is gone
      return;
    }
    if (type !== 'touch') { drop(); fingers.clear(); two = null; } // the pen wins over a palm that came first
    const press: Press = { ...at, type, erase: e.button === 2 || !!(e.buttons & (ERASER | RIGHT)) };
    const does = e.button === 1 ? 'move' : o.down(press);
    if (does) one = { id: e.pointerId, does, from: at, last: at, press };
  };
  const move = (e: PointerEvent) => {
    const at = local(e);
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, at);
    if (two && fingers.size === 2) {
      const now = pair();
      o.pan?.(now.x - two.x, now.y - two.y);
      if (two.d > 0 && now.d > 0) o.zoom?.(now.x, now.y, now.d / two.d);
      two = now;
      return;
    }
    if (one?.id !== e.pointerId) { if (!one && !fingers.size && e.pointerType !== 'touch') o.hover?.(at); return; }
    if (one.does === 'tap' && Math.hypot(at.x - one.from.x, at.y - one.from.y) > FAR) one.does = 'move';
    if (one.does === 'draw') {
      const { last, press } = one, n = Math.max(1, Math.ceil(Math.hypot(at.x - last.x, at.y - last.y) / APART));
      one.last = at;
      batch(() => { for (let i = 1; i <= n; i++) o.move({ ...press, x: last.x + ((at.x - last.x) * i) / n, y: last.y + ((at.y - last.y) * i) / n }); }); // drawn once
      return;
    }
    if (one.does !== 'move') return;
    o.pan?.(at.x - one.last.x, at.y - one.last.y);
    one.last = at;
  };
  const over = (e: PointerEvent, taken: boolean) => {
    fingers.delete(e.pointerId);
    if (two || fingers.size) { two = fingers.size === 2 ? pair() : null; return; } // the finger that stays draws nothing
    if (one?.id !== e.pointerId) return;
    const was = one, press = { ...was.press, ...(taken ? {} : local(e)) };
    one = null;
    if (was.does === 'draw') { if (taken) o.cancel(); else o.up(press); }
    if (was.does === 'tap' && !taken) o.tap?.({ ...was.press, ...was.from });
  };
  const up = (e: PointerEvent) => over(e, false), cancel = (e: PointerEvent) => over(e, true);
  const leave = () => { if (!one) o.hover?.(null); };
  const wheel = (e: WheelEvent) => {
    if (!o.zoom && !o.pan) return;
    e.preventDefault();
    if (one?.does === 'draw') return;
    const { x, y } = local(e), px = e.deltaMode === 1 ? 32 : 1; // lines (Firefox)
    if (o.zoom) o.zoom(x, y, Math.exp(-Math.max(-100, Math.min(100, e.deltaY * px)) * 0.0014)); // 1.15 for a notch, less for a touchpad's little steps
    else o.pan!(-e.deltaX * px, -e.deltaY * px);
  };
  const none = (e: Event) => e.preventDefault(); // the right button erases, and a long press opens nothing

  const on: [string, (e: never) => void][] = [
    ['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', cancel], ['pointerleave', leave], ['wheel', wheel], ['contextmenu', none],
  ];
  for (const [name, f] of on) el.addEventListener(name, f as EventListener, { passive: false });
  return () => { drop(); for (const [name, f] of on) el.removeEventListener(name, f as EventListener); };
}
