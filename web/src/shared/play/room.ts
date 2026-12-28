// The room a play area leaves its board: what the way back, the numbers and the tools take at each edge. For a board that
// lies under all of them (PlayFrame's `under`): it fits itself into the room, and moved or enlarged it runs to the edges.
import type { Layout } from '../layout';

export type Room = { top: number; right: number; bottom: number; left: number };
const BAR = 88; // px: the desktop's bar (play-frame.css)

/** `boxes`: what stands over the board. Upright they are at the top and the bottom, on its side in two columns; below a desktop's bar at the side. */
export function roomOf(boxes: Room[], win: { width: number; height: number }, layout: Layout): Room {
  const room = { top: layout === 'desktop' ? BAR : 0, right: 0, bottom: 0, left: 0 };
  for (const b of boxes) {
    if (b.right <= b.left || b.bottom <= b.top) continue;
    if (layout.endsWith('-side') || (layout === 'desktop' && b.top >= BAR)) {
      if (b.left + b.right < win.width) room.left = Math.max(room.left, b.right); else room.right = Math.max(room.right, win.width - b.left);
    } else if (b.top + b.bottom < win.height) room.top = Math.max(room.top, b.bottom); else room.bottom = Math.max(room.bottom, win.height - b.top);
  }
  return { top: Math.round(room.top), right: Math.round(room.right), bottom: Math.round(room.bottom), left: Math.round(room.left) };
}
