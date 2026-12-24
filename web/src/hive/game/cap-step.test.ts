// The keyboard's ring: every cap of every level must be reached with the arrow keys, whatever the cells' shapes.
import { describe, expect, it } from 'vitest';
import { parse } from '../core/rules.js';
import { LEVELS } from '../levels';
import { type Arrow, capStep, firstCap } from './cap-step';

type Board = ReturnType<typeof parse>;
const ARROWS: Arrow[] = ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'];
const centre = (b: Board, c: number) => b.geo.centre(b, c) as [number, number];
/** The caps that `from` never gets to. */
function missed(b: Board, open: ArrayLike<number>, from: number): number[] {
  const seen = new Set([from]), todo = [from];
  for (let c = todo.pop(); c !== undefined; c = todo.pop()) for (const a of ARROWS) {
    const to = capStep(b, open, c, a);
    if (to !== null && !seen.has(to)) { seen.add(to); todo.push(to); }
  }
  return Array.from({ length: b.n }, (_, c) => c).filter((c) => !open[c] && !seen.has(c));
}
/** The cells from which the first cap can not be reached (with `missed`: every cap leads to every other). */
function stuck(b: Board, open: ArrayLike<number>): number[] {
  const to = firstCap(b, open)!, home = new Set([to]), from = Array.from({ length: b.n }, (_, c) => ARROWS.map((a) => capStep(b, open, c, a)));
  for (let more = true; more;) { more = false; from.forEach((ways, c) => { if (!home.has(c) && ways.some((w) => w !== null && home.has(w))) { home.add(c); more = true; } }); }
  return Array.from({ length: b.n }, (_, c) => c).filter((c) => !home.has(c));
}
const KINDS = [['hexagons', undefined], ['octagons', 'oct'], ['blocks', 'blocks']] as const;

describe('the ring', () => {
  for (const [name, tiling] of KINDS) {
    const levels = LEVELS.filter((l) => l.tiling === tiling);
    it(`${name}: the arrow keys lead from every cap of every level to every other`, () => {
      expect(levels.length).toBeGreaterThan(50);
      const bad = levels.flatMap((l) => { const b = parse(l), m = missed(b, b.open, firstCap(b, b.open)!), s = stuck(b, b.open); return m.length || s.length ? [`${LEVELS.indexOf(l) + 1}: ${m} | ${s}`] : []; });
      expect(bad).toEqual([]);
    });
    it(`${name}: also half way and near the end, from an opened cell`, () => {
      let rnd = 11;
      const r = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647, bad: string[] = [];
      for (const l of levels.filter((_, i) => i % Math.ceil(levels.length / 60) === 0)) {
        const b = parse(l);
        for (const share of [0.5, 0.8, 0.93]) {
          const open = Uint8Array.from(b.open, (o) => (o || r() < share ? 1 : 0)), done = [...open].flatMap((o, c) => (o ? [c] : []));
          const m = missed(b, open, done[Math.floor(r() * done.length)]);
          if (m.length) bad.push(`${LEVELS.indexOf(l) + 1} ${share}: ${m}`);
        }
      }
      expect(bad).toEqual([]);
    });
    it(`${name}: an arrow never goes the other way`, () => {
      for (const l of levels.slice(0, 20)) {
        const b = parse(l);
        for (let c = 0; c < b.n; c++) for (const a of ARROWS) {
          const to = capStep(b, b.open, c, a);
          if (to === null) continue;
          expect(b.open[to]).toBe(0);
          const [x, y] = centre(b, c), [u, v] = centre(b, to), along = { ArrowLeft: x - u, ArrowRight: u - x, ArrowUp: y - v, ArrowDown: v - y }[a];
          expect(along).toBeGreaterThan(0);
        }
      }
    });
  }
  it('Right and then Left on hexagons is back where it was', () => {
    const b = parse({ w: 5, h: 3, rows: ['hhhhh', 'hhhhh', 'hhhhh'], marks: ['.....', '.....', '.....'], lines: [] });
    let c = b.idx[1 * 5 + 0];
    for (const [a, x] of [['ArrowRight', 1], ['ArrowRight', 2], ['ArrowRight', 3], ['ArrowLeft', 2], ['ArrowLeft', 1], ['ArrowLeft', 0]] as const) { c = capStep(b, b.open, c, a)!; expect(b.pos[c]).toEqual([x, 1]); }
    expect(capStep(b, b.open, c, 'ArrowLeft')).toBeNull();
  });
});
