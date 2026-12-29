import { cleanup, render } from '@solidjs/testing-library';
import { Festive } from './Festive';
import { boardFrame } from './frames';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

// what is drawn on the canvas since it was last cleared, and how much of it is seen
let drawn = 0;
const ctx = new Proxy({} as Record<string, unknown>, {
  get: (o, k: string) => (k in o ? o[k] : (..._: unknown[]) => {
    if (k === 'clearRect') drawn = 0;
    if (k === 'fill' || k === 'fillRect') drawn++;
    return k.startsWith('create') ? { addColorStop() {} } : undefined;
  }),
  set: (o, k: string, v) => { o[k] = v; return true; },
});
const original = HTMLCanvasElement.prototype.getContext;
beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 29, 12), toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] });
  HTMLCanvasElement.prototype.getContext = (() => ctx) as never;
  localStorage.clear();
});
afterEach(() => { cleanup(); document.body.className = ''; vi.useRealTimers(); HTMLCanvasElement.prototype.getContext = original; });

for (const board of [false, true]) { // (in this order: the clock starts anew for each, the board's last frame is remembered)
  test(`the fireworks fade out as a level opens and leave nothing behind ${board ? 'while its board draws' : 'before its board draws'}, and come back after it`, () => {
    document.body.className = 'home';
    const canvas = render(() => <Festive />).container.querySelector('canvas')!;
    const seen = () => (canvas.style.opacity === '' ? 1 : Number(canvas.style.opacity));
    // a firework in full bloom
    for (let i = 0; i < 400 && drawn < 20; i++) vi.advanceTimersByTime(20);
    expect([drawn >= 20, seen()]).toEqual([true, 1]);

    document.body.className = 'game';
    const steps: number[] = [];
    for (let i = 0; i < 60; i++) { vi.advanceTimersByTime(20); if (board) boardFrame(performance.now()); if (drawn) steps.push(seen()); }
    expect(steps.some((x) => x > 0.2 && x < 0.8)).toBe(true); // bit by bit
    expect(steps).toEqual([...steps].sort((a, b) => b - a));
    expect(drawn).toBe(0);
    const clear = vi.fn(); ctx.clearRect = clear;
    for (let i = 0; i < 60; i++) { vi.advanceTimersByTime(20); if (board) boardFrame(performance.now()); }
    expect(clear).not.toHaveBeenCalled(); // and it rests
    delete ctx.clearRect;

    document.body.className = 'home';
    let most = 0;
    for (let i = 0; i < 500; i++) { vi.advanceTimersByTime(20); most = Math.max(most, drawn); }
    expect([most >= 20, seen()]).toEqual([true, 1]);
  });
}
