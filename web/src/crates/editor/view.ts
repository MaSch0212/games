// Where the room lies on the editor's screen, and how large. Its cells have places that stay the same while the room grows
// at any side ("the ground"), so nothing moves under the finger; `x` and `y` are where the ground's cell (0, 0) starts.
export type View = { tile: number; x: number; y: number };
/** Cells on the ground: from the room's left column and top row on. */
export type Cells = { x: number; y: number; w: number; h: number };
/** px of the window that nothing stands on */
export type Area = { left: number; top: number; width: number; height: number };

const SMALLEST = 10, LARGEST = 90, CLOSEST = 96; // px a tile: to fit, to fill a large screen, zoomed in
const EDGE = 0.5; // tiles kept free round a room that does not grow

/** All of it in the middle of the area. `ring`: with a free cell at each side, to draw on (across, down). */
export function fitView(c: Cells, a: Area, ring: { x: boolean; y: boolean }): View {
  const room = (free: boolean) => (free ? 2 : EDGE);
  const tile = Math.max(SMALLEST, Math.min(LARGEST, Math.floor(Math.min(a.width / (c.w + room(ring.x)), a.height / (c.h + room(ring.y))))));
  return { tile, x: Math.round(a.left + (a.width - c.w * tile) / 2 - c.x * tile), y: Math.round(a.top + (a.height - c.h * tile) / 2 - c.y * tile) };
}

/** The room and the free cells round it stay in the area; what is larger than it covers it. */
export function heldIn(v: View, c: Cells, a: Area): View {
  const hold = (at: number, from: number, size: number, start: number, length: number) => {
    const low = start - (from - 1) * v.tile, high = start + length - (from + size + 1) * v.tile;
    return Math.max(Math.min(low, high), Math.min(Math.max(low, high), at));
  };
  return { tile: v.tile, x: hold(v.x, c.x, c.w, a.left, a.width), y: hold(v.y, c.y, c.h, a.top, a.height) };
}

/** `factor` larger round a point, never smaller than `least`. Tiles are whole pixels, so their lines stay sharp: `wanted` carries the rest to the next call. */
export function zoomAt(v: View, x: number, y: number, factor: number, least: number, wanted = v.tile): { view: View; wanted: number } {
  const to = Math.max(least, Math.min(Math.max(CLOSEST, least), wanted * factor)), tile = Math.round(to), k = tile / v.tile;
  return { view: { tile, x: x - (x - v.x) * k, y: y - (y - v.y) * k }, wanted: to };
}

export const cellAt = (v: View, x: number, y: number) => ({ x: Math.floor((x - v.x) / v.tile), y: Math.floor((y - v.y) / v.tile) });

/** The cells between two, without the first: a fast finger skips some, and what it draws has no gaps, not at a corner either. */
export function between(a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [], dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  let { x, y } = a;
  for (let i = 0, j = 0; i < dx || j < dy;) {
    if ((i + 0.5) * dy < (j + 0.5) * dx) { x += Math.sign(b.x - a.x); i++; } else { y += Math.sign(b.y - a.y); j++; }
    out.push({ x, y });
  }
  return out;
}

const ease = (p: number) => 1 - (1 - p) ** 3;
/** From one view to another, `p` from 0 to 1. */
export const onTheWay = (a: View, b: View, p: number): View => {
  const at = (from: number, to: number) => from + (to - from) * ease(p);
  return p >= 1 ? b : { tile: at(a.tile, b.tile), x: at(a.x, b.x), y: at(a.y, b.y) };
};
