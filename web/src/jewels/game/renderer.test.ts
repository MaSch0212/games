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
  expect(sfx.mock.calls.filter(([name]) => name === 'target')).toHaveLength(1);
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
