// The frames a game board draws, for the page's other animations (the holiday background) to draw in those same
// frames. Every update of the screen costs a phone power, whatever changed; two animations on clocks of their own
// update it at the sum of their rates (a board idling at 24 frames a second and snow at 24: up to 48 updates).

const listeners = new Set<(ms: number) => void>();
let lastAt = -Infinity;

/** A board has drawn a frame at `ms` (performance.now()). */
export function boardFrame(ms: number) {
  lastAt = ms;
  for (const f of listeners) f(ms);
}

/** Calls `f` after every frame a board draws; returns the way to stop. */
export function onBoardFrame(f: (ms: number) => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** Whether a board has drawn lately (it idles at 24 frames a second, so `within` covers a few of its frames). */
export const boardDrawing = (within = 200) => performance.now() - lastAt < within;
