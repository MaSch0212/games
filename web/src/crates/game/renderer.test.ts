import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { laserRefusal, parseLevel, step } from '../core/engine.js';
import { createRenderer, cropOf } from './renderer.js';

// A stand-in 2D context that draws nothing and counts what the board does: frames (one clearRect each) and
// whether the tip's dashed line was drawn in a frame.
function fakeContext() {
  const frames: { dash: boolean }[] = [];
  const gradient = { addColorStop() {} };
  const ctx: any = new Proxy({}, {
    get(target: any, name) {
      if (name in target) return target[name];
      if (name === 'clearRect') return () => frames.push({ dash: false });
      // the tip's dashes are 0.12 : 0.2 of a tile (target rings and belts have other ones)
      if (name === 'setLineDash') return (a: number[]) => { if (a.length === 2 && Math.abs(a[1] / a[0] - 0.2 / 0.12) < 0.01 && frames.length) frames[frames.length - 1].dash = true; };
      if (name === 'createLinearGradient' || name === 'createRadialGradient' || name === 'createPattern') return () => gradient;
      if (name === 'measureText') return () => ({ width: 10 });
      if (name === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      return () => {};
    },
    set(target: any, name, value) { target[name] = value; return true; },
  });
  return { ctx, frames };
}

let callbacks: FrameRequestCallback[] = [];
const HZ = 120;

// a 120 Hz screen: every frame advances the clock by 1/120 s and runs what was requested for it
function runFrames(n: number) {
  for (let i = 0; i < n; i++) {
    vi.advanceTimersByTime(1000 / HZ);
    const due = callbacks;
    callbacks = [];
    for (const cb of due) cb(performance.now());
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  callbacks = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { callbacks.push(cb); return callbacks.length; });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup() {
  const { ctx, frames } = fakeContext();
  const canvas = document.createElement('canvas');
  canvas.getContext = (() => ctx) as any;
  const stage = document.createElement('div');
  const r = createRenderer(canvas, stage);
  const L = parseLevel(['########', '#@     #', '#  $  .#', '########']);
  r.load(L, L.start, { intro: false });
  runFrames(30); // past the start
  return { r, L, frames };
}

test('the board draws at most 60 frames a second during a move, also on a 120 Hz screen', () => {
  const { r, L, frames } = setup();
  const moved = step(L, L.start, 3)!;
  frames.length = 0;
  r.show(moved.state, moved.ev, 'right');
  runFrames(24); // 0.2 s: the move is still animating
  expect(frames.length).toBeGreaterThanOrEqual(11);
  expect(frames.length).toBeLessThanOrEqual(13);
});

test('when nothing moves the board keeps idling at a lower rate and does not stop', () => {
  const { frames } = setup();
  runFrames(HZ * 10); // 10 s without a move
  frames.length = 0;
  runFrames(HZ * 2);
  expect(frames.length / 2).toBeGreaterThan(18);
  expect(frames.length / 2).toBeLessThan(26);
});

test('a tip stays on the board while the player walks along it', () => {
  const { r, L, frames } = setup();
  const p = L.start.p;
  r.setTip({ kind: 'walk', dir: 3, from: p, to: p + 3, route: [p, p + 1, p + 2, p + 3], box: null });
  runFrames(5);
  const moved = step(L, L.start, 3)!;
  frames.length = 0;
  r.show(moved.state, moved.ev, 'right');
  r.setTip({ kind: 'walk', dir: 3, from: p, to: p + 3, route: [p + 1, p + 2, p + 3], box: null }); // what the game does after a step
  runFrames(40);
  expect(frames.length).toBeGreaterThan(5);
  expect(frames.filter((f) => !f.dash)).toEqual([]);
});

// random rooms with every mechanic, random moves, pulls and undos, animations cut short or played out: drawing never
// throws and never gets a coordinate that is not a number
test('random play with every mechanic draws without errors', () => {
  let bad: string[] = [];
  const { ctx } = fakeContext();
  const checked = new Proxy(ctx, {
    get(target: any, name) {
      const v = target[name];
      if (typeof v !== 'function') return v;
      return (...args: unknown[]) => {
        if (args.some((a) => typeof a === 'number' && !Number.isFinite(a))) bad.push(`${String(name)}(${args.join(', ')})`);
        return v(...args);
      };
    },
    set(target: any, name, value) { target[name] = value; return true; },
  });
  const canvas = document.createElement('canvas');
  canvas.getContext = (() => checked) as any;
  const r = createRenderer(canvas, document.createElement('div'));
  let seed = 11;
  const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const names = ['up', 'down', 'left', 'right'];
  let moves = 0;
  for (let li = 0; li < 400 && moves < 800; li++) {
    const w = ri(5, 9), h = ri(5, 8);
    const g: string[][] = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? '#' : ' ')));
    const put = (ch: string) => { for (let t = 0; t < 200; t++) { const x = ri(1, w - 2), y = ri(1, h - 2); if (g[y][x] === ' ') { g[y][x] = ch; return; } } };
    for (let i = ri(1, 4); i > 0; i--) { put('$A'[ri(0, 1)]); put('.a'[ri(0, 1)]); }
    for (const ch of '~~^<OO::pnnsweewmm/\\==kHHx X f Y 1 1 4 4 %'.replace(/ /g, '')) if (rnd() < 0.5) put(ch);
    if (rnd() < 0.5) g[0][ri(1, w - 2)] = 'D';
    put('@');
    const L = parseLevel(g.map((row) => row.join('')));
    if (L.errors.some((e: string) => !e.includes('targets') && !e.includes('colour'))) continue;
    r.load(L, L.start, { intro: false });
    runFrames(3);
    const past: any[] = [];
    let S: any = L.start;
    for (let m = 0; m < 60; m++) {
      if (past.length && rnd() < 0.1) { S = past.pop(); r.show(S, null, null); runFrames(ri(1, 40)); continue; }
      const di = rnd() < 0.15 ? ri(4, 7) : ri(0, 3);
      const res = step(L, S, di);
      if (!res) { const why = laserRefusal(L, S, di); if (why) r.zap(names[di & 3], why); else r.bump(names[di & 3]); continue; }
      past.push(S);
      S = res.state;
      r.show(S, res.ev, names[di & 3]);
      runFrames(ri(1, 40));
      moves++;
    }
  }
  expect(bad.slice(0, 5)).toEqual([]);
  expect(moves).toBeGreaterThan(600);
}, 30000);

test('an outer row or column of nothing but wall is cropped; one with an emitter or a room in it is not', () => {
  const crop = (rows: string[]) => {
    const L = parseLevel(rows);
    return cropOf(L, new Set(Array.from({ length: L.n }, (_, k) => k).filter((k) => ' @$.'.includes(rows[Math.floor(k / L.w)][k % L.w]))));
  };
  expect(crop(['#####', '#@$.#', '#####'])).toEqual({ left: 0.43, right: 0.43, top: 0.43, bottom: 0.43 });
  expect(crop(['##D##', '#@$.#', '#####']).top).toBe(0); // a laser emitter
  expect(crop(['#####', ' @$.#', '#####']).left).toBe(0); // open at the edge
});

test('cropped, the room fills the board place with tiles up to 84 px', () => {
  const at = (w: number, h: number) => {
    const { ctx } = fakeContext(), canvas = document.createElement('canvas'), stage = document.createElement('div');
    canvas.getContext = (() => ctx) as any;
    Object.defineProperties(stage, { clientWidth: { value: w }, clientHeight: { value: h } });
    const r = createRenderer(canvas, stage, { crop: true });
    const L = parseLevel(['#####', '#@$.#', '#####']);
    r.load(L, L.start, { intro: false });
    return r.geometry().tile;
  };
  expect(at(390, 700)).toBe(84); // 390 / (5 - 0.86) = 94, but 84 at most
  expect(at(300, 700)).toBe(72); // 300 / 4.14
});

test('with a view, the canvas is as large as the stage and the level lies where the caller says', () => {
  const { ctx } = fakeContext(), canvas = document.createElement('canvas'), stage = document.createElement('div');
  canvas.getContext = (() => ctx) as any;
  Object.defineProperties(stage, { clientWidth: { value: 390 }, clientHeight: { value: 700 } });
  let view = { tile: 32, x: 40, y: 200 };
  const r = createRenderer(canvas, stage, { view: () => view }), L = parseLevel(['#####', '#@$.#', '#####']);
  r.load(L, L.start, { intro: false });
  expect(r.geometry().tile).toBe(32);
  const before = r.player();
  view = { tile: 32, x: 50, y: 180 };
  r.place();
  const now = r.player();
  expect([now.x - before.x, now.y - before.y]).toEqual([10, -20]);
});
