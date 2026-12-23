// Aiming and shooting with the mouse, a finger or the keyboard, shared by the levels and Zen/Rush.
// The mouse aims as it moves; a press (or a finger) aims while held and shoots on release. A press on the small bubble or
// a tap on the cannon swaps, and so do the right mouse button and the wheel. Letting go below the cannon shoots nothing: while the press is
// there, the aim line is hidden, so the player sees the shot is called off; after it the cannon points straight up and
// the line stays hidden until the next press (with a mouse: until it moves).
// A finger rolling off the glass moves a few pixels as it lifts, which turns the cannon just before the shot: moves of a
// finger (or pen) in the last moment before it lifts that stay within a slip of where it was are not aimed by
// (`liftAim`), so a careful shot goes where it was aimed.
import type { createRenderer } from './renderer.js';

type Renderer = ReturnType<typeof createRenderer>;
export type InputHandlers = {
  renderer: () => Renderer;
  /** No aiming or shooting now (a dialog is open, the game is over). */
  blocked: () => boolean;
  aim: () => number;
  setAim: (deg: number) => void;
  fire: () => void;
  swap: () => void;
  /** Keys of the screen itself (undo, restart, help); return true when handled. Called before aiming keys. */
  key?: (e: KeyboardEvent) => boolean;
};

/** How long before a finger lifts its moves may be a slip (ms), and how far they may go to be one (CSS px). */
export const SLIP_MS = 150, SLIP_PX = 8;

type Sample = { t: number; x: number; y: number; deg: number | null };

/**
 * The aim to shoot with when a finger lifts at `up` after `track` (its aims while pressed, oldest first): the aim it had
 * before the last SLIP_MS when every move since stayed within SLIP_PX of it (a slip), else null (shoot as aimed).
 */
export function liftAim(track: Sample[], up: { t: number; x: number; y: number }): number | null {
  let k = track.length - 1;
  while (k >= 0 && track[k].t >= up.t - SLIP_MS) k--;
  if (k < 0 || k === track.length - 1) return null; // no move in the last moment, or no aim from before it
  const from = track[k];
  if (from.deg == null) return null;
  const far = [...track.slice(k + 1), up].some((p) => Math.hypot(p.x - from.x, p.y - from.y) > SLIP_PX);
  return far ? null : from.deg;
}

const FIELDS = new Set(['INPUT', 'TEXTAREA', 'SELECT']), PRESSED = new Set(['BUTTON', 'A']);
/** Whether a key belongs to what has the focus: any in a field, Space and Enter on a button or a link reached with the keyboard. One
 * clicked with the mouse keeps the focus too, but whoever aims with the mouse wants Space to shoot. */
function forElement(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  return !!el && (FIELDS.has(el.tagName) || el.isContentEditable || ((e.key === ' ' || e.key === 'Enter') && PRESSED.has(el.tagName) && el.matches(':focus-visible')));
}

/** Listens on the canvas and the window; returns what stops listening. */
export function attachInput(canvas: HTMLCanvasElement, h: InputHandlers): () => void {
  let pressed: { swap: boolean; cannon: boolean } | null = null;
  /** a finger's aims while it is down (not a mouse's) */
  let track: Sample[] = [];
  const onDown = (e: PointerEvent) => {
    if (h.blocked()) return;
    if (e.button === 2) { e.preventDefault(); h.swap(); return; }
    if (e.button > 0) return;
    const p = h.renderer().pointAt(e.clientX, e.clientY);
    pressed = { swap: p.swap, cannon: p.cannon };
    track = e.pointerType === 'mouse' ? [] : [{ t: e.timeStamp, x: e.clientX, y: e.clientY, deg: p.deg }];
    canvas.setPointerCapture?.(e.pointerId);
    if (!p.swap) h.renderer().setAimOff(p.below || !!p.cannon);
    if (!p.swap && !p.cannon && p.deg != null) h.setAim(p.deg);
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') h.renderer().setPointer(e.clientX, e.clientY);
    if (h.blocked() || (e.pointerType !== 'mouse' && !pressed) || pressed?.swap) return;
    const p = h.renderer().pointAt(e.clientX, e.clientY);
    if (pressed?.cannon) { if (p.cannon) return; pressed.cannon = false; } // still a tap on it; past it, a drag that aims
    h.renderer().setAimOff(!!pressed && p.below);
    if (p.deg != null && (!p.swap || pressed)) h.setAim(p.deg);
    if (pressed && e.pointerType !== 'mouse') {
      track.push({ t: e.timeStamp, x: e.clientX, y: e.clientY, deg: p.deg });
      // only the last moment matters: keep a little more than it
      while (track.length > 2 && track[1].t < e.timeStamp - 4 * SLIP_MS) track.shift();
    }
  };
  const onUp = (e: PointerEvent) => {
    const was = pressed;
    pressed = null;
    if (!was || h.blocked()) { h.renderer().setAimOff(false); return; }
    const p = h.renderer().pointAt(e.clientX, e.clientY);
    if (was.cannon && p.cannon) { h.renderer().setAimOff(false); h.swap(); return; }
    if (was.swap) { h.renderer().setAimOff(false); if (p.swap) h.swap(); return; }
    if (p.below) { h.setAim(90); return; } // called off: the cannon back up, the line stays hidden
    h.renderer().setAimOff(false);
    if (e.pointerType !== 'mouse') {
      const deg = liftAim(track, { t: e.timeStamp, x: e.clientX, y: e.clientY });
      if (deg != null && deg !== h.aim()) h.setAim(deg); // a slip as the finger lifted: the aim from before it
    }
    track = [];
    h.fire();
  };
  const onCancel = () => { pressed = null; track = []; h.renderer().setAimOff(false); };
  const onMenu = (e: Event) => e.preventDefault(); // the right button swaps
  let lastWheel = 0;
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (h.blocked() || Math.abs(e.deltaY) + Math.abs(e.deltaX) < 1) return;
    // one swap per turn of the wheel: a touchpad sends a burst of small steps
    if (e.timeStamp - lastWheel > 250) h.swap();
    lastWheel = e.timeStamp;
  };
  const onLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse') h.renderer().setPointer(null, null); };
  const onKey = (e: KeyboardEvent) => {
    if (forElement(e)) return;
    if (h.key?.(e)) return;
    if (e.ctrlKey || e.metaKey || e.altKey || h.blocked()) return;
    const step = e.shiftKey ? 0.3 : 1.5;
    switch (e.key) {
      case 'ArrowLeft': case 'a': case 'A': e.preventDefault(); h.setAim(h.aim() + step); break;
      case 'ArrowRight': case 'd': case 'D': e.preventDefault(); h.setAim(h.aim() - step); break;
      case ' ': case 'Enter': case 'ArrowUp': case 'w': case 'W': e.preventDefault(); h.fire(); break;
      case 's': case 'S': case 'x': case 'X': e.preventDefault(); h.swap(); break;
    }
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('contextmenu', onMenu);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKey);
  return () => {
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onCancel);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('contextmenu', onMenu);
    canvas.removeEventListener('wheel', onWheel);
    window.removeEventListener('keydown', onKey);
  };
}
