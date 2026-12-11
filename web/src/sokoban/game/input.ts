// Keyboard, touch/mouse on the board and the D-pad.
import type { Dir } from './session';

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
};
const dirOf = (dx: number, dy: number): Dir => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));

export type InputHandlers = {
  /** What is in front: the board, or a dialog. */
  front(): 'board' | 'tutorial' | 'generating' | 'win';
  move(dir: Dir): void;
  undo(): void;
  restart(): void;
  tip(): void;
  closeTutorial(): void;
  player(): { x: number; y: number; tile: number };
};

/** Binds all controls; the returned function releases everything. */
export function bindInput(board: HTMLElement, dpad: HTMLElement, h: InputHandlers): () => void {
  const off: (() => void)[] = [];
  const on = (target: EventTarget, type: string, fn: (e: any) => void) => {
    target.addEventListener(type, fn);
    off.push(() => target.removeEventListener(type, fn));
  };

  on(window, 'keydown', (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const front = h.front();
    if (front === 'tutorial') { if (e.key === 'Escape') h.closeTutorial(); return; } // Enter/Space activate the focused button
    if (front === 'generating') return;
    if (front === 'win') {
      if (e.key === 'r' || e.key === 'R') h.restart();
      return;
    }
    const dir = KEYS[e.key];
    if (dir) { e.preventDefault(); h.move(dir); }
    else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); h.undo(); }
    else if (e.key === 'r' || e.key === 'R') h.restart();
    else if (e.key === 't' || e.key === 'T') h.tip();
  });

  // Touch / pen / mouse on the board:
  //  - drag: one step per tile-ish of finger travel, so a long drag walks several steps
  //  - tap: one step toward the tapped side of the player
  let drag: { x: number; y: number; startX: number; startY: number; moved: boolean } | null = null;
  on(board, 'pointerdown', (e: PointerEvent) => {
    if (!e.isPrimary) return;
    board.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false };
  });
  on(board, 'pointermove', (e: PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < Math.max(24, h.player().tile * 0.7)) return;
    drag.moved = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    h.move(dirOf(dx, dy));
  });
  on(board, 'pointerup', (e: PointerEvent) => {
    const d = drag;
    drag = null;
    if (!d || d.moved || Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 12) return;
    const p = h.player();
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.hypot(dx, dy) < p.tile * 0.4) return; // tapped the player itself
    h.move(dirOf(dx, dy));
  });
  on(board, 'pointercancel', () => { drag = null; });

  // D-pad: press to step, hold to repeat
  let holdTimer: ReturnType<typeof setTimeout> | undefined, holdInterval: ReturnType<typeof setInterval> | undefined;
  const stopHold = () => { clearTimeout(holdTimer); clearInterval(holdInterval); };
  for (const b of dpad.querySelectorAll<HTMLElement>('[data-dir]')) {
    const dir = b.dataset.dir as Dir;
    on(b, 'pointerdown', (e: Event) => {
      e.preventDefault();
      stopHold();
      h.move(dir);
      holdTimer = setTimeout(() => { holdInterval = setInterval(() => h.move(dir), 130); }, 300);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) on(b, type, stopHold);
    on(b, 'contextmenu', (e: Event) => e.preventDefault());
  }
  on(window, 'blur', stopHold);

  return () => { stopHold(); for (const f of off) f(); };
}
