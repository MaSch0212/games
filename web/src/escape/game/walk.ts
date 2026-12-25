// Where Pim walks: round the field on its frame. All in cells from the grid's corner, without a canvas.
import { DX, DY } from '../core/board.js';
import { cornersAt, loopsOf, solidOf, type View } from './paint';

/** A place on the frame: `s` cells along its loop. `free`: no gate there, so he may stop. */
export type Spot = { loop: number; s: number; x: number; y: number; free: boolean };
export type Walk = ReturnType<typeof walkOf>;

/** The way round `v`, `off` cells outside the floor (less than half a cell, so that narrow notches stay open). */
export function walkOf(v: Pick<View, 'W' | 'H' | 'floor' | 'exits'>, off: number) {
  const gates = new Set(v.exits.flatMap((e) => e.cells)), spots: Spot[] = [];
  const loops = loopsOf(solidOf(v), v.W).map((corners, loop) => {
    const at = cornersAt(corners, 1, -off), starts: number[] = [];
    let length = 0;
    corners.forEach(([x, y, d], i) => {
      const [ax, ay] = at[i]!, [bx, by] = at[(i + 1) % at.length]!, [nx, ny] = corners[(i + 1) % corners.length]!, inX = DX[(d + 1) % 4]!, inY = DY[(d + 1) % 4]!;
      starts.push(length);
      if (d === (corners[(i + corners.length - 1) % corners.length]![2] + 1) % 4) spots.push({ loop, s: length, x: ax, y: ay, free: true });
      for (let k = 0; k < Math.abs(nx - x) + Math.abs(ny - y); k++) {
        const mx = x + DX[d]! * (k + 0.5), my = y + DY[d]! * (k + 0.5), px = mx - inX * off, py = my - inY * off;
        const beyond = Math.floor(my - inY / 2) * v.W + Math.floor(mx - inX / 2);
        spots.push({ loop, s: length + Math.abs(px - ax) + Math.abs(py - ay), x: px, y: py, free: !gates.has(beyond) });
      }
      length += Math.abs(bx - ax) + Math.abs(by - ay);
    });
    return { at, starts, length };
  });
  /** The shorter way from one place of a loop to another: how far, negative against the clock. */
  const way = (loop: number, from: number, to: number) => { const L = loops[loop]!.length, d = (((to - from) % L) + L) % L; return d > L / 2 ? d - L : d; };
  return {
    spots, way,
    wrap: (loop: number, s: number) => { const L = loops[loop]!.length; return ((s % L) + L) % L; },
    at(loop: number, s: number): [number, number] {
      const { at, starts } = loops[loop]!;
      let i = starts.length - 1;
      while (i > 0 && starts[i]! > s) i--;
      const [ax, ay] = at[i]!, [bx, by] = at[(i + 1) % at.length]!, k = s - starts[i]!, len = Math.abs(bx - ax) + Math.abs(by - ay) || 1;
      return [ax + ((bx - ax) * k) / len, ay + ((by - ay) * k) / len];
    },
    /** The free place nearest to one of some points; of two as near, the one with the shorter way from `from`. */
    near(points: (readonly [number, number])[], from?: Pick<Spot, 'loop' | 's'>): Spot | null {
      let best: Spot | null = null, least = Infinity;
      for (const p of spots) {
        if (!p.free) continue;
        const d = Math.min(...points.map(([x, y]) => Math.hypot(p.x - x, p.y - y))) + (from ? 0.02 * (from.loop === p.loop ? Math.abs(way(p.loop, from.s, p.s)) : loops[p.loop]!.length) : 0);
        if (d < least) { least = d; best = p; }
      }
      return best;
    },
  };
}
