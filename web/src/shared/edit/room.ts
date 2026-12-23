// The room an editor leaves its board when the board lies under everything (Hive's): what the bar, the tools and the
// panel take at each edge.
import type { Room } from '../play/room';

type Box = { left: number; top: number; right: number; bottom: number };

/** What stands at which edge; a box without a size is not there. */
export function editRoom(boxes: [edge: keyof Room, box: Box][], win: { width: number; height: number }): Room {
  const room: Room = { top: 0, right: 0, bottom: 0, left: 0 };
  for (const [edge, b] of boxes) {
    if (b.right <= b.left || b.bottom <= b.top) continue;
    const takes = { top: b.bottom, left: b.right, right: win.width - b.left, bottom: win.height - b.top }[edge];
    room[edge] = Math.max(room[edge], Math.round(takes));
  }
  return room;
}
