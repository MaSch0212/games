// Where a tip or a mistake in words stands: beside the honey sign, on a phone on its side at the top, on a desktop to the
// right of the comb; at the other end when it would cover the cell it speaks of
// (on a phone then across the whole width). It never covers the tools.
import type { Layout } from '../../shared/layout';
import type { Room } from '../../shared/play/room';

export type Place = { layout: Layout; win: { width: number; height: number }; room: Room; sign: Room };
const GAP = 10, EDGE = 12;

const rightOfSign = (p: Place) => p.sign.left + p.sign.right < p.win.width;
export function noteWidth(p: Place): number {
  if (p.layout === 'desktop') return Math.min(330, p.win.width - 2 * EDGE);
  if (p.layout === 'phone-side') return p.win.width - p.room.left - p.room.right - 2 * EDGE;
  return Math.min(420, (rightOfSign(p) ? p.win.width - p.sign.right : p.sign.left) - GAP - EDGE);
}

/** `height`: the note's at a width; `cells`: what it must not cover. When every spot would, the one that covers least. */
export function placeNote(p: Place, height: (width: number) => number, cells: Room[]): { left: number; top: number; width: number } {
  const { win, room, sign } = p, width = noteWidth(p), low = win.height - Math.max(room.bottom, 0), high = height(width);
  const at = (left: number, top: number, w = width, h = high) => ({ left: Math.round(left), top: Math.round(Math.max(8, top)), width: w, bottom: Math.max(8, top) + h });
  const right = win.width - width - 24, beside = rightOfSign(p) ? sign.right + GAP : EDGE;
  const spots = p.layout === 'desktop' ? [at(right, room.top + 204), at(right, low - high - 24), at(right, room.top + 16)]
    : p.layout === 'phone-side' ? [at(room.left + EDGE, 8), at(room.left + EDGE, win.height - high - 8)]
    : [at(beside, sign.bottom - high), at(beside, room.top + 8)];
  const covers = (s: ReturnType<typeof at>) => cells.filter((c) => c.right > s.left && c.left < s.left + s.width && c.bottom > s.top && c.top < s.bottom).length;
  if (p.layout === 'phone' && spots.every(covers)) { // across the whole width it is lower
    const w = win.width - 2 * EDGE, h = height(w);
    spots.push(at(EDGE, room.top + 8, w, h), at(EDGE, sign.top - GAP - h, w, h));
  }
  const least = Math.min(...spots.map(covers)), { left, top, width: wide } = spots.find((s) => covers(s) === least)!;
  return { left, top, width: wide };
}
