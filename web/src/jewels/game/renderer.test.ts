import { afterEach, expect, test, vi } from 'vitest';
import { initialState, loadLevel, movesOf, play } from '../core/engine.js';

const sfx = vi.hoisted(() => vi.fn());
vi.mock('../../shared/audio', async (all) => ({ ...(await all<object>()), sfx }));
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test('without motion a cascade shows all its points as one number, which goes again, and sounds once', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }));
  let texts: string[] = [];
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({} as Record<string, unknown>, { get: (o, k) => (k === 'fillText' ? (s: string) => texts.push(s) : k === 'clearRect' ? () => { texts = []; } : k in o ? o[k as string] : () => gradient) });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  vi.stubGlobal('Path2D', class { addPath() {} });
  const { createRenderer } = await import('./renderer.js');
  const stage = document.createElement('div');
  Object.defineProperties(stage, { clientWidth: { value: 400 }, clientHeight: { value: 400 } });
  const found = Array.from({ length: 200 }, (_, seed) => {
    const L = loadLevel({ rows: Array.from({ length: 6 }, () => '*.'.repeat(6)), colors: 5, seed, goals: { points: 1e6 }, moves: 9 }), st = initialState(L);
    return movesOf(L, st).map((move) => ({ L, st, move, result: play(L, st, move)! }));
  }).flat().find((x) => x.result.steps.length > 2)!;
  const renderer = createRenderer(document.createElement('canvas'), stage, found.L, {});
  renderer.load(found.st);
  sfx.mockClear();
  await renderer.play(found.result, found.move);
  expect(texts).toContain(`+${found.result.points}`);
  expect(texts.filter((s) => s.startsWith('+'))).toHaveLength(1);
  expect(sfx.mock.calls.filter(([name]) => name === 'match')).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1000);
  expect(texts.filter((s) => s.startsWith('+'))).toEqual([]);
  renderer.destroy();
});

test('a lantern that leaves with the next move is framed, below gaps at the top too', async () => {
  const strokes: unknown[] = [], gradient = { addColorStop() {} };
  const ctx = new Proxy({} as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => gradient), set: (o, k, v) => { if (k === 'strokeStyle') strokes.push(v); o[k as string] = v; return true; } });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  vi.stubGlobal('Path2D', class { addPath() {} });
  const { createRenderer } = await import('./renderer.js');
  const framed = (rows: string[]) => {
    const L = loadLevel({ rows, colors: 5, seed: 1, goals: { lanterns: 1 }, moves: 9 }), stage = document.createElement('div');
    Object.defineProperties(stage, { clientWidth: { value: 400 }, clientHeight: { value: 400 } });
    strokes.length = 0;
    const renderer = createRenderer(document.createElement('canvas'), stage, L, {});
    renderer.load(initialState(L));
    renderer.destroy();
    return strokes.includes('#ff5a5f');
  };
  expect([['alb.c.', 'b.c.a.'], ['##b.c.', 'alc.b.'], ['b.b.c.', 'alc.b.']].map(framed)).toEqual([true, true, false]);
});

test('a board at rest is drawn at the low rate, also while a tip stands, and its tray only once', async () => {
  vi.resetModules();
  vi.useFakeTimers();
  let wells = 0;
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({} as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => gradient), set: (o, k, v) => { if (k === 'fillStyle' && v === '#232a3e') wells++; o[k as string] = v; return true; } });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  const { createRenderer } = await import('./renderer.js'), { onBoardFrame } = await import('../../shared/frames');
  let frames = 0;
  const stop = onBoardFrame(() => frames++);
  const L = loadLevel({ rows: Array.from({ length: 6 }, () => '*.'.repeat(6)), colors: 5, seed: 3, goals: { points: 1e6 }, moves: 9 }), st = initialState(L), move = movesOf(L, st)[0]!;
  const stage = document.createElement('div');
  Object.defineProperties(stage, { clientWidth: { value: 400 }, clientHeight: { value: 400 } });
  const renderer = createRenderer(document.createElement('canvas'), stage, L, {});
  const during = async (ms: number) => { frames = 0; await vi.advanceTimersByTimeAsync(ms); return frames; };
  renderer.load(st);
  await during(500);
  expect(wells).toBe(18); // every other one of the 36, once
  expect(await during(2000)).toBeLessThanOrEqual(50);
  renderer.hint(move);
  const tipped = await during(2000);
  expect(tipped).toBeGreaterThan(20);
  expect(tipped).toBeLessThanOrEqual(50);
  void renderer.play(play(L, st, move)!, move);
  expect(await during(300)).toBeGreaterThan(14);
  expect(wells).toBe(18);
  renderer.destroy();
  expect(await during(500)).toBe(0);
  stop();
});

test('jewels are heard the moment they touch down, not when all is still', async () => {
  let now = 0, frames: FrameRequestCallback[] = [];
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  const gradient = { addColorStop() {} };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(new Proxy({} as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => gradient) }) as never);
  vi.stubGlobal('Path2D', class { addPath() {} });
  vi.resetModules();
  const { createRenderer } = await import('./renderer.js');
  const stage = document.createElement('div');
  Object.defineProperties(stage, { clientWidth: { value: 400 }, clientHeight: { value: 400 } });
  // three in a line go: what stands over them falls one cell, what stood over nothing stays
  const L = loadLevel({ rows: ['c.d.e.b.', 'd.e.c.d.', 'a.a.c.a.', 'c.d.a.e.'], refill: false }), st = initialState(L);
  const move = { kind: 'swap', a: 10, b: 14 } as const, result = play(L, st, move)!;
  const renderer = createRenderer(document.createElement('canvas'), stage, L, {});
  renderer.load(st);
  sfx.mockClear();
  let through = 0;
  const heard: number[] = [];
  sfx.mockImplementation((name: string) => { if (name === 'settle') heard.push(now); });
  void renderer.play(result, move).then(() => { through = now; });
  for (let i = 0; i < 400 && !through; i++) { now += 10; const f = frames; frames = []; for (const g of f) g(now); await Promise.resolve(); }
  expect(result.steps).toHaveLength(1);
  // each on its own, one after the other; the last still bounces for 41 of its 205 ms
  expect(heard).toHaveLength(result.steps[0]!.fell.length);
  expect(new Set(heard).size).toBe(heard.length);
  expect(through - heard.at(-1)!).toBeGreaterThanOrEqual(30);
  sfx.mockReset();
  renderer.destroy();
});

test('a move that joins is shown at once and only once, also while another one that joined is still on its way', async () => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({} as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => gradient) });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  vi.stubGlobal('Path2D', class { addPath() {} });
  const { createRenderer } = await import('./renderer.js');
  const L = loadLevel({ rows: Array.from({ length: 6 }, () => '*.'.repeat(6)), colors: 5, seed: 1, goals: { points: 1e6 }, moves: 9 }), state = initialState(L), stage = document.createElement('div');
  Object.defineProperties(stage, { clientWidth: { value: 400 }, clientHeight: { value: 400 } });
  const renderer = createRenderer(document.createElement('canvas'), stage, L, {});
  renderer.load(state);
  const swap = (a: number) => ({ kind: 'swap', a, b: a + 1 }), [first, second, third] = [swap(0), swap(12), swap(24)];
  const trades = () => sfx.mock.calls.filter(([name]) => name === 'trade').length;
  let next = [first];
  sfx.mockClear();
  const through = renderer.run(() => { const moves = next; next = []; return moves.length ? { moves, step: null, shuffled: false, state, factor: 1 } : null; });
  await vi.advanceTimersByTimeAsync(100);
  renderer.join(second); next = [second];
  expect(trades()).toBe(2); // not only when the first is through
  expect([12, 13, 24].map((i) => renderer.resting(i))).toEqual([false, false, true]);
  await vi.advanceTimersByTimeAsync(110); // the first is through, the second not yet
  renderer.join(third); next = [third];
  await vi.advanceTimersByTimeAsync(1000);
  await through;
  expect(trades()).toBe(3);
  renderer.destroy();
});
