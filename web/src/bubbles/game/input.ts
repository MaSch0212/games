// Aiming and shooting with the mouse, a finger or the keyboard, shared by the levels and Zen/Rush.
// The mouse aims as it moves; a press (or a finger) aims while held and shoots on release. A press on the small bubble
// swaps, and so do the right mouse button and the wheel. Letting go below the cannon shoots nothing: while the press is
// there, the aim line is hidden, so the player sees the shot is called off; after it the cannon points straight up and
// the line stays hidden until the next press (with a mouse: until it moves).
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

/** Listens on the canvas and the window; returns what stops listening. */
export function attachInput(canvas: HTMLCanvasElement, h: InputHandlers): () => void {
  let pressed: { swap: boolean } | null = null;
  const onDown = (e: PointerEvent) => {
    if (h.blocked()) return;
    if (e.button === 2) { e.preventDefault(); h.swap(); return; }
    if (e.button > 0) return;
    const p = h.renderer().pointAt(e.clientX, e.clientY);
    pressed = { swap: p.swap };
    canvas.setPointerCapture?.(e.pointerId);
    if (!p.swap) h.renderer().setAimOff(p.below);
    if (!p.swap && p.deg != null) h.setAim(p.deg);
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') h.renderer().setPointer(e.clientX, e.clientY);
    if (h.blocked() || (e.pointerType !== 'mouse' && !pressed) || pressed?.swap) return;
    const p = h.renderer().pointAt(e.clientX, e.clientY);
    h.renderer().setAimOff(!!pressed && p.below);
    if (p.deg != null && (!p.swap || pressed)) h.setAim(p.deg);
  };
  const onUp = (e: PointerEvent) => {
    const was = pressed;
    pressed = null;
    if (!was || h.blocked()) { h.renderer().setAimOff(false); return; }
    const p = h.renderer().pointAt(e.clientX, e.clientY);
    if (was.swap) { h.renderer().setAimOff(false); if (p.swap) h.swap(); return; }
    if (p.below) { h.setAim(90); return; } // called off: the cannon back up, the line stays hidden
    h.renderer().setAimOff(false);
    h.fire();
  };
  const onCancel = () => { pressed = null; h.renderer().setAimOff(false); };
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
    if (h.key?.(e)) return;
    if (e.ctrlKey || e.metaKey || e.altKey || h.blocked()) return;
    const step = e.shiftKey ? 0.3 : 1.5;
    switch (e.key) {
      case 'ArrowLeft': case 'a': case 'A': e.preventDefault(); h.setAim(h.aim() + step); break;
      case 'ArrowRight': case 'd': case 'D': e.preventDefault(); h.setAim(h.aim() - step); break;
      case ' ': case 'Enter': case 'ArrowUp': case 'w': case 'W': e.preventDefault(); h.fire(); break;
      case 's': case 'S': case 'x': case 'X': case 'Tab': e.preventDefault(); h.swap(); break;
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
