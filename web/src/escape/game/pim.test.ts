// What Pim does at the board, as his pose says it: nothing is drawn here.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { viewOfLayout } from './paint';
import { createPim, type Pim } from './pim';

let reduced = false;
beforeEach(() => { reduced = false; vi.useFakeTimers({ toFake: ['performance'], now: 1000 }); vi.stubGlobal('matchMedia', () => ({ matches: reduced })); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

// a red gate in the middle of the upper side, a blue one at the lower left
const rows = ['###11###', '#......#', '#......#', '#......#', '#2######'], v = viewOfLayout({ rows, blocks: rows.map((r) => '.'.repeat(r.length)), kinds: [], exits: [] });
const [red, blue] = [v.exits.find((e) => e.color === 1)!, v.exits.find((e) => e.color === 2)!];
const ready = () => { const p = createPim(); p.place(v, 50, true); return p; };
/** Lets time pass, a frame every 16 ms: his poses. */
const after = (p: Pim, ms: number) => { const all = []; for (let t = 0; t < ms; t += 16) { vi.advanceTimersByTime(16); all.push(p.pose(performance.now())); } return all; };
const far = (a: { x: number; y: number }, e: typeof red) => Math.min(...e.cells.map((c) => Math.hypot((c % v.W) + 0.5 - a.x, Math.floor(c / v.W) + 0.5 - a.y)));
const onGate = (a: { x: number; y: number }) => Math.min(far(a, red), far(a, blue)) < 0.75;

test('he runs to the gate that takes the block in hand, soon there, and never stops on a gate', () => {
  const p = ready();
  expect(onGate(after(p, 16)[0]!)).toBe(false);
  for (const e of [blue, red, blue]) {
    p.take([4, 2], [e], v.W);
    const there = after(p, 1000).at(-1)!;
    expect(far(there, e)).toBeLessThan(1.6);
    expect(onGate(there)).toBe(false);
  }
});

test('he pulls the block out with his hand on the gate, and is glad', () => {
  const p = ready();
  p.take([4, 2], [red], v.W);
  after(p, 1000);
  p.pull(red, v.W);
  const poses = after(p, 1200);
  expect(poses.slice(0, 15).some((q) => q.hand && q.o.tilt !== 0)).toBe(true);
  expect(poses.some((q) => q.o.happy && q.o.lift > 0.2)).toBe(true);
  expect(after(p, 1000).at(-1)!.o.happy).toBe(false);
});

test('a block that is out before he is there: he still comes, and is glad there', () => {
  const p = ready();
  p.pull(blue, v.W);
  const poses = after(p, 2000), glad = poses.find((q) => q.o.happy)!;
  expect(far(glad, blue)).toBeLessThan(1.6);
});

test('his eyes follow the block in hand; he beckons where it can go out', () => {
  const p = ready();
  p.take([1, 3], [], v.W);
  expect(after(p, 32).at(-1)!.o.lookX).toBeLessThan(0);
  p.follow([7, 3], null, v.W);
  expect(after(p, 32).at(-1)!.o.lookX).toBeGreaterThan(0);
  p.follow([4, 1], red, v.W);
  const q = after(p, 1000).at(-1)!;
  expect([q.o.happy, !!q.hand]).toEqual([true, true]);
});

test('he points at the block of a tip until it is gone', () => {
  const p = ready();
  p.pointAt([1.5, 3.5]);
  expect(after(p, 1200).at(-1)!.hand).toBeTruthy();
  p.pointAt(null);
  expect(after(p, 100).at(-1)!.hand).toBeNull();
});

test('a refusal, a bomb, a level lost or won: his face says it', () => {
  const p = ready();
  p.refused([3, 2]);
  expect(after(p, 100).at(-1)!.o.wince).toBe(true);
  p.startle();
  expect(after(p, 500).at(-1)!.o.shock).toBe(1);
  expect(after(p, 1500).at(-1)!.o.shock).toBe(0);
  p.setMood('lost');
  p.pull(blue, v.W); // the move that lost the level took a block out: he does not cheer
  const lost = after(p, 3000);
  expect(lost.every((q) => q.o.shock === 1 && q.o.lift < 0.01)).toBe(true);
  p.setMood('won');
  expect(after(p, 500).some((q) => q.o.lift > 0.2 && q.o.happy)).toBe(true);
  p.setMood('fine');
  expect(after(p, 100).at(-1)!.o.happy).toBe(false);
});

test('left alone he strolls a little, and rests in between', () => {
  const p = ready(), start = after(p, 16)[0]!, poses = after(p, 30000);
  expect(poses.some((q) => Math.hypot(q.x - start.x, q.y - start.y) > 0.5)).toBe(true);
  expect(poses.every((q) => q.hand === null)).toBe(true);
});

test('with reduced motion he stays where he stands; only his eyes and his face change', () => {
  reduced = true;
  const p = ready(), start = after(p, 16)[0]!;
  p.take([1, 3], [blue], v.W);
  const held = after(p, 500).at(-1)!;
  p.pull(blue, v.W);
  p.setMood('won');
  const won = after(p, 500).at(-1)!;
  for (const q of [held, won]) expect([q.x, q.y, q.o.lift, q.o.tilt]).toEqual([start.x, start.y, 0, 0]);
  expect(held.o.lookX).toBeLessThan(0);
  expect(won.o.happy).toBe(true);
  expect(p.lively(performance.now())).toBe(false);
});

test('another size of the board leaves him where he is; a field without floor has no place for him', () => {
  const p = ready();
  p.take([4, 2], [blue], v.W);
  const at = after(p, 1000).at(-1)!;
  p.place(v, 24, false);
  expect(Math.hypot(p.pose(performance.now()).x - at.x, p.pose(performance.now()).y - at.y)).toBeLessThan(0.4);
  expect(() => createPim().place(viewOfLayout({ rows: ['###'], blocks: ['...'], kinds: [], exits: [] }), 40, true)).not.toThrow();
});

/** Takes every drawing call and draws nothing. */
const nothing: unknown = new Proxy(() => {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nothing), set: () => true, apply: () => nothing });

test('his canvas is a square at every size, also where a new one is as wide as he needs already', () => {
  for (let tile = 20; tile < 90; tile += 0.25) {
    const canvas = document.createElement('canvas'), p = createPim();
    canvas.getContext = (() => nothing) as never;
    p.place(v, tile, true);
    p.draw(canvas, performance.now(), 2, (x, y) => [x, y]);
    expect([canvas.height, canvas.style.width], `${tile}`).toEqual([canvas.width, `${canvas.width / 2}px`]);
  }
});
