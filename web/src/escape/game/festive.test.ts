import { expect, test } from 'vitest';
import { HOLIDAYS } from '../../shared/holiday';
import { festoon, ledges, placesOf } from './festive';
import { solidOf, viewOfLayout } from './paint';

const v = viewOfLayout({ rows: ['#11###', '#...##', '2.a..#', '#u...#', '######'], blocks: Array(5).fill('......'), kinds: [], exits: [] }), at = (x: number, y: number) => y * v.W + x;

test('nothing of a holiday lies on an exit, a mat or paint', () => {
  const { plain, wall, sides } = placesOf(v), is = (c: number, dx: number, dy: number) => sides.some((s) => s.join() === [c, dx, dy].join());
  expect(plain).not.toContain(at(2, 2)); // the mat
  expect(plain).not.toContain(at(1, 3)); // the paint
  expect(wall).toEqual([at(3, 1), at(4, 2)]); // (the other two are below the exit)
  expect([is(at(1, 1), 0, -1), is(at(1, 2), -1, 0), is(at(1, 1), -1, 0), is(at(3, 1), 0, -1)]).toEqual([false, false, true, true]);
});

test('snow and grass lie on the frame\'s open top edges, beside the exits', () => {
  expect(ledges(v, solidOf(v), 0.5)).toEqual([[3, 0.5, 1.5], [4.5, 1.5, 1]]);
});

test('every holiday draws something, the same each time', () => {
  const run = (h: (typeof HOLIDAYS)[number]) => {
    const out: string[] = [];
    festoon(new Proxy({} as Record<string, unknown>, { get: (_, k: string) => (...a: unknown[]) => { out.push(k + a.join()); }, set: () => true }) as unknown as CanvasRenderingContext2D, v, 40, h, solidOf(v), 0.5);
    return out;
  };
  for (const h of HOLIDAYS) { expect(run(h).filter((x) => /^(fill|stroke)/.test(x)).length, h).toBeGreaterThan(0); expect(run(h), h).toEqual(run(h)); }
});
