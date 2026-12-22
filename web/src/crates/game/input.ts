// Keyboard, swipes and taps (anywhere on the game screen) and the D-pad.
import { closesHelp } from '../../shared/dialog-keys';
import type { Dir } from './session';

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
};
const dirOf = (dx: number, dy: number): Dir => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));

export type InputHandlers = {
  /** What is in front: the board, or a dialog. */
  front(): 'board' | 'tutorial' | 'generating' | 'win' | 'dialog';
  /** pull: Shift held, or pull mode on (the handler decides). */
  move(dir: Dir, pull?: boolean): void;
  /** Turns pull mode on or off (P). */
  togglePull(): void;
  undo(): void;
  restart(): void;
  tip(): void;
  closeTutorial(): void;
  player(): { x: number; y: number; tile: number };
};

/** Binds all controls; the returned function releases everything. */
export function bindInput(board: HTMLElement, dpad: HTMLElement, h: InputHandlers): () => void {
  const off: (() => void)[] = [];
  const on = (target: EventTarget, type: string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
    target.addEventListener(type, fn, opts);
    off.push(() => target.removeEventListener(type, fn));
  };

  on(window, 'keydown', (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const front = h.front();
    if (front === 'tutorial') { if (closesHelp(e)) h.closeTutorial(); return; } // Enter/Space activate the focused button
    if (front === 'generating' || front === 'dialog') return; // the dialog handles its own keys
    if (front === 'win') {
      if (e.key === 'r' || e.key === 'R') h.restart();
      return;
    }
    const dir = KEYS[e.key];
    if (dir) { e.preventDefault(); h.move(dir, e.shiftKey); }
    else if (e.key === 'p' || e.key === 'P') h.togglePull();
    else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); h.undo(); }
    else if (e.key === 'r' || e.key === 'R') h.restart();
    else if (e.key === 't' || e.key === 'T') h.tip();
  });

  // Touch / pen / mouse anywhere on the game screen (not on buttons, the header or a dialog):
  //  - swipe: exactly one step per swipe, as soon as the finger has travelled far enough;
  //    the finger has to lift before the next swipe, so a long swipe never walks too far
  //  - swipe and hold: once the finger rests for a moment after the step, keep walking that way until it lifts
  //  - tap on the board: one step toward the tapped side of the player
  const SWIPE = 28; // px of travel that make a swipe
  const STILL = 12; // px a resting finger may wander
  const HOLD = 400, REPEAT = 150; // ms of rest before walking on, ms per step while walking
  type Touch = { id: number; x: number; y: number; dir?: Dir; restX: number; restY: number; walking: boolean };
  let touch: Touch | null = null;
  let restTimer: ReturnType<typeof setTimeout> | undefined, walkTimer: ReturnType<typeof setInterval> | undefined;
  const stopWalk = () => { clearTimeout(restTimer); clearInterval(walkTimer); };
  const release = () => { stopWalk(); touch = null; };
  const waitForRest = (t: Touch) => {
    clearTimeout(restTimer);
    restTimer = setTimeout(() => {
      t.walking = true;
      walkTimer = setInterval(() => {
        if (touch !== t || h.front() !== 'board') { stopWalk(); return; }
        h.move(t.dir!);
      }, REPEAT);
    }, HOLD);
  };
  const ignored = (target: EventTarget | null) =>
    target instanceof Element && !!target.closest('button, a, input, select, textarea, label, header, .overlay, [role="menu"], [role="dialog"]');
  on(window, 'pointerdown', (e: PointerEvent) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    release();
    if (h.front() !== 'board' || ignored(e.target)) return;
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY, restX: 0, restY: 0, walking: false };
  });
  on(window, 'pointermove', (e: PointerEvent) => {
    const t = touch;
    if (!t || e.pointerId !== t.id) return;
    if (t.dir) { // stepped already: walk on once the finger rests (a finger still moving is not resting)
      if (t.walking || Math.hypot(e.clientX - t.restX, e.clientY - t.restY) <= STILL) return;
      t.restX = e.clientX; t.restY = e.clientY;
      waitForRest(t);
      return;
    }
    const dx = e.clientX - t.x, dy = e.clientY - t.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE || h.front() !== 'board') return;
    t.dir = dirOf(dx, dy);
    t.restX = e.clientX; t.restY = e.clientY;
    h.move(t.dir);
    waitForRest(t);
  });
  on(window, 'pointerup', (e: PointerEvent) => {
    const t = touch;
    if (!t || e.pointerId !== t.id) return;
    release();
    if (t.dir || e.target !== board || h.front() !== 'board') return;
    if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 12) return;
    const p = h.player();
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.hypot(dx, dy) < p.tile * 0.4) return; // tapped the player itself
    h.move(dirOf(dx, dy));
  });
  on(window, 'pointercancel', (e: PointerEvent) => { if (touch?.id === e.pointerId) release(); });
  // Without this the browser still sees a fast swipe as a fling, and a tap right after it (say on Undo)
  // only stops that fling and never clicks.
  on(window, 'touchmove', (e: TouchEvent) => { if (touch && e.cancelable) e.preventDefault(); }, { passive: false });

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
  on(window, 'blur', () => { stopHold(); release(); });

  return () => { stopHold(); release(); for (const f of off) f(); };
}
