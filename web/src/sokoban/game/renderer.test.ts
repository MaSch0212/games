import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { parseLevel, step } from '../core/engine.js';
import { createRenderer } from './renderer.js';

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
