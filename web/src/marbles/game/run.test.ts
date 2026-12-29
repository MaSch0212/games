import { expect, test } from 'vitest';
import { compile } from '../core/board.js';
import { generate } from '../core/generator.js';
import { apply, happened, isOver, load, openable, start } from '../core/play.js';
import { solve } from '../core/solver.js';
import type { Board, Layout, State } from '../core/types';
import { LEVELS } from '../levels';
import { SCENES } from './help-scenes';
import { geometryOf, nineOf } from './paint';
import { createRun, hurry, type Heard, type Pour } from './run';
import { pathOf } from './way';

const counted = (ring: number[]) => { const n = Array(11).fill(0); for (const c of ring) if (c) n[c]++; return n; };
const wanted = (B: Board, S: State) => Array.from({ length: 11 }, (_, k) => (k ? S.a[B.belt + k]! * 3 : 0));
const lanesOf = (B: Board, S: State) => B.lanes.map((_, l) => S.a[B.pos + l]!);

function stage(level: Layout) {
  const B = compile(level), heard: Heard[] = [];
  let seed = 7;
  const run = createRun(B, geometryOf(B, 4), (h) => heard.push(h), () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; });
  let S = start(B);
  run.snap(S);
  return {
    B, run, heard, state: () => S,
    tap(b: number) {
      const ev = happened(), before = S;
      S = apply(B, S, b, ev);
      run.pour(S, ev.opened.map((o, i): Pour => ({ nine: nineOf({ ...B.boxes[o.box]!, color: o.color }), cell: o.cell, half: B.boxes[o.box]!.half < 0 ? undefined : B.boxes[o.box]!.half, n: o.sets * 3, way: pathOf(B, before, o.cell), wait: i * 0.1 })), ev);
    },
    /** Runs until it rests: how many seconds that took. */
    rest() { let t = 0; while (!run.resting && t < 60) { run.step(1 / 60); t += 1 / 60; } return t; },
  };
}
// levels from all over the campaign, and those of the extras it does not have yet
const some: (Layout & { id: string })[] = [...LEVELS.filter((_, i) => i % 47 === 0 || i > 704), ...['gate', 'chameleon', 'big', 'parcel', 'mixed', 'moon', 'roller', 'wool', 'icy', 'duo', 'cat'].map((id) => ({ ...SCENES[id]!.level, id })),
  // and larger ones, where a lot goes on at once
  ...['mixed', 'moon', 'roller', 'wool', 'icy', 'duo'].map((id, i, all) => ({ ...generate({ tier: 3, features: [id, all[(i + 2) % 6]!], seed: 5 + i, timeMs: 6000 })!.level, id: `${id}+` }))];

test('a level played to its end, each tap awaited: the belt and the trays end up where the rules are, in a few seconds', () => {
  let longest = 0;
  for (const l of some) {
    const s = stage(l), r = solve(s.B, undefined, { beam: 200, ms: 3000 });
    for (const b of r.taps ?? []) {
      s.tap(b);
      longest = Math.max(longest, s.rest());
      expect([s.run.shown, counted(s.run.ring)], l.id).toEqual([lanesOf(s.B, s.state()), wanted(s.B, s.state())]);
      expect(s.run.going, `${l.id}: a full tray stopped halfway out`).toEqual([]);
    }
  }
  expect(longest).toBeLessThan(14); // most take four; the belt is as slow as one can follow
}, 30000);

test('tapped as fast as one can, it ends the same way', () => {
  for (const l of some) {
    const s = stage(l);
    for (const b of solve(s.B, undefined, { beam: 200, ms: 3000 }).taps ?? []) { s.tap(b); for (let i = 0; i < 9; i++) s.run.step(1 / 60); }
    expect(s.rest(), l.id).toBeLessThan(40); // (30 or so at most; which way the solver finds in its time differs)
    expect([s.run.shown, counted(s.run.ring)], l.id).toEqual([lanesOf(s.B, s.state()), wanted(s.B, s.state())]);
  }
}, 30000);

test('after the last tap all of it is seen to the end, soon enough also when tapped fast', () => {
  let longest = 0;
  for (const l of some) {
    const s = stage(l);
    for (const b of solve(s.B, undefined, { beam: 200, ms: 3000 }).taps ?? []) { s.tap(b); for (let i = 0; i < 15; i++) s.run.step(1 / 60); }
    s.run.end();
    longest = Math.max(longest, s.rest());
    expect([s.run.shown, s.run.going, s.run.hops], l.id).toEqual([lanesOf(s.B, s.state()), [], []]);
  }
  expect(longest).toBeLessThan(14); // far from the renderer's limit, which would cut it off
}, 30000);

test('above a doubler the marbles fall straight through it, and what it adds comes out of it', () => {
  const s = stage({ rows: ['1.', '2.', '=.', '..'], parts: [], covers: [], lanes: ['222222111111'], room: 14 });
  s.tap(s.B.boxes.findIndex((b) => b.color === 2));
  expect(s.run.loose.length).toBe(18);
  expect(s.run.loose.filter((m) => m.y === 2.5).length).toBe(9);
  expect(Math.min(...s.run.loose.filter((m) => m.y === 2.5).map((m) => m.wait))).toBeGreaterThan(0.1);
  s.rest();
  s.tap(s.B.boxes.findIndex((b) => b.color === 1));
  expect(s.run.loose.every((m) => m.way!.every(([x]) => x < 1))).toBe(true);
  s.rest();
  expect(s.run.shown).toEqual([12]);
});

test('too many marbles: the belt is full and the rest runs over', () => {
  let seen = 0;
  for (const l of LEVELS.filter((_, i) => i % 60 === 40)) {
    const s = stage(l);
    while (!isOver(s.B, s.state()) && openable(s.B, s.state()).length) { const free = openable(s.B, s.state()); s.tap(free.at(-1)!.box); }
    if (!isOver(s.B, s.state())) continue;
    seen++;
    s.rest();
    expect([s.run.over, s.run.ring.every(Boolean), s.heard.some((h) => h.kind === 'over')], l.id).toEqual([true, true, true]);
  }
  expect(seen).toBeGreaterThan(3);
});

test('finish skips to the end, snap shows a state at once', () => {
  const s = stage(LEVELS[8]!);
  s.tap(openable(s.B, s.state())[0]!.box);
  s.run.step(0.1);
  s.run.finish();
  expect([s.run.resting, s.run.shown, counted(s.run.ring)]).toEqual([true, lanesOf(s.B, s.state()), wanted(s.B, s.state())]);
  s.run.snap(start(s.B));
  expect(counted(s.run.ring)).toEqual(wanted(s.B, start(s.B)));
});

test('the belt keeps its pace for a box or two, hurries a little for a few and much only for a heap or after a long time', () => {
  expect([hurry(9, 0), hurry(9, 5)]).toEqual([1, 1]);
  expect(hurry(18, 3)).toBeLessThan(1.15);
  expect(hurry(36, 3)).toBeCloseTo(1.35, 1);
  expect(hurry(80, 3)).toBeGreaterThan(3);
  expect(hurry(0, 60)).toBeCloseTo(1.6);
});

test('a heap of marbles stays calm: none is thrown across the funnel or out of it', () => {
  const l = LEVELS.find((x) => x.id === 'mhe1jgof38')!, s = stage(l), g = geometryOf(s.B, 4), was = new Map<object, [number, number]>();
  let most = 0, far = 0, out = 0;
  for (let i = 0; i < 1200; i++) {
    const next = i % 9 ? [] : openable(s.B, s.state()).map((o) => ({ b: o.box, n: load(s.B, apply(s.B, s.state(), o.box)) })).sort((a, b) => a.n - b.n);
    if (next.length && !isOver(s.B, s.state())) s.tap(next[0]!.b);
    s.run.step(1 / 60);
    const heap = s.run.loose.filter((m) => !m.way);
    most = Math.max(most, s.run.loose.length);
    for (const m of heap) {
      const p = was.get(m);
      if (p) far = Math.max(far, Math.hypot(m.x - p[0], m.y - p[1]));
      if (Math.abs(m.x - g.cx) > g.W / 2 || m.y > g.neck + 0.1) out++;
      was.set(m, [m.x, m.y]);
    }
  }
  expect(most).toBeGreaterThan(120);
  expect([far < 0.6, out], `${far}`).toEqual([true, 0]); // (it was more than a whole cell in one picture)
});
