import { expect, test } from 'vitest';
import { AURORA, EMBER, PRISM, THUNDER } from '../core/cells.js';
import { CHARGE_MS, fall, force, KICK_MS, LONGEST_MS, plan, pushed, TOUCH } from './blasts.js';

type Fired = { at: number; kind: number; took: number[]; with?: number };
const of = (...fired: Fired[]) => plan({ fired } as never, 8, () => 0);

test('a line without special jewels goes at once', () => {
  expect(of()).toMatchObject({ shots: [], end: 0 });
});

test('the lightning of a Thunder takes its jewels one after the other, from the middle out', () => {
  const p = of({ at: 27, kind: THUNDER, took: [28, 29, 30, 26, 19] });
  expect(p.at.get(27)).toBe(CHARGE_MS);
  expect(p.at.get(28)!).toBeGreaterThan(p.at.get(27)!);
  expect(p.at.get(29)!).toBeGreaterThan(p.at.get(28)!);
  expect(p.at.get(30)!).toBeGreaterThan(p.at.get(29)!);
  expect(p.at.get(26)).toBe(p.at.get(19));
});

test('one that is hit goes off after the one that hit it', () => {
  const p = of({ at: 0, kind: EMBER, took: [1, 8, 9] }, { at: 9, kind: THUNDER, took: [10, 17] });
  expect(p.shots[1]!.t).toBe(p.hit.get(9)! + CHARGE_MS);
  expect(p.hit.get(9)!).toBeGreaterThan(p.shots[0]!.t);
  expect(p.at.get(10)!).toBeGreaterThan(p.shots[1]!.t);
  expect(p.by.get(10)).toBe(p.shots[1]);
});

test('a Prism takes its jewels one by one, in an order of chance, and shines until the last', () => {
  const took = [3, 12, 20, 33, 41], fired = [{ at: 5, kind: PRISM, took }];
  const orders = new Set(Array.from({ length: 20 }, () => plan({ fired } as never, 8).shots[0]!.order.join()));
  expect(orders.size).toBeGreaterThan(1);
  const p = of(...fired), s = p.shots[0]!;
  expect([...s.order].sort((a, b) => a - b)).toEqual(took);
  expect(s.order.map((i: number) => p.at.get(i))).toEqual(s.beams);
  expect(new Set(s.beams).size).toBe(5);
  expect(p.at.get(5)).toBe(p.end);
});

test('of two that go off together only the first has a shot, and a long chain is kept short', () => {
  expect(of({ at: 1, kind: EMBER, with: EMBER, took: [0, 2] }, { at: 0, kind: EMBER, took: [] }).shots).toHaveLength(1);
  const long = of(...Array.from({ length: 30 }, (_, k) => ({ at: k, kind: EMBER, took: [k + 1] })));
  expect(long.end).toBeCloseTo(LONGEST_MS);
  expect(Math.max(...long.shots.map((s) => s.t))).toBeLessThanOrEqual(LONGEST_MS);
});

test('what each does, alone and together', () => {
  expect(force(EMBER)).toMatchObject({ fire: 1, wide: 0 });
  expect(force(THUNDER)).toMatchObject({ fire: 0, wide: 1, diagonal: false });
  expect(force(THUNDER, THUNDER)).toMatchObject({ wide: 1, diagonal: true });
  expect(force(THUNDER, EMBER)).toMatchObject({ fire: 1, wide: 3 });
  const aurora = force(AURORA);
  expect(aurora.wide).toBe(3);
  expect(aurora.fire).toBeGreaterThan(1);
  expect(force(PRISM, EMBER).beams).toBe(true);
});

test('a blast pushes away from it, the closer the more, and all come back', () => {
  const shocks = [{ x: 0, y: 0, t0: 0, power: 0.6, reach: 5 }];
  const near = pushed(shocks, 2, 0, 110), far = pushed(shocks, 0, -4, 140);
  expect(near[0]).toBeGreaterThan(0.1);
  expect(near[1]).toBe(0);
  expect(far[1]).toBeLessThan(0);
  expect(-far[1]!).toBeLessThan(near[0]!);
  expect(pushed(shocks, 2, 0, KICK_MS + 200)).toEqual([0, 0]);
  expect(pushed(shocks, 7, 0, 100)).toEqual([0, 0]);
});

test('jewels land one after the other, in a column the lower one first, and even many soon', () => {
  const board = Array.from({ length: 64 }, (_, i) => ({ col: i % 8, row: Math.floor(i / 8), way: 8 }));
  for (const falls of [[{ col: 0, row: 3, way: 1 }, { col: 0, row: 2, way: 1 }, { col: 1, row: 3, way: 4 }], board]) {
    const r = fall(falls), land = (f: (typeof r.falls)[number]) => f.wait + TOUCH * f.time;
    r.lands.slice(1).forEach((t: number, k: number) => expect(t - r.lands[k]!).toBeGreaterThan(0));
    for (const a of r.falls) for (const b of r.falls) if (a.col === b.col && a.row > b.row) expect(land(a)).toBeLessThan(land(b));
    expect(r.dur).toBeLessThanOrEqual(130 + 75 * Math.max(...falls.map((f) => f.way)) + 150);
  }
  expect(fall([])).toEqual({ falls: [], dur: 0, lands: [] });
});

test('past a gap in the board, what is above does not let go before the one it follows', () => {
  const [low, high] = fall([{ col: 0, row: 6, way: 4 }, { col: 0, row: 3, way: 1 }]).falls;
  expect(high!.wait).toBeGreaterThanOrEqual(low!.wait);
});
