import { afterEach, expect, test, vi } from 'vitest';
import { attachInput } from './input';

let detach = () => {};
afterEach(() => detach());

/** A board of 4 × 4 cells, 100 px each, and a pointer on it. */
function board(turn = false) {
  const canvas = document.createElement('canvas'), move = vi.fn();
  let selected = -1;
  const falling = new Set<number>();
  let step = () => {};
  const landing = new Set<number>();
  const renderer = { onStep: (f: () => void) => { step = f; }, landing: (i: number) => landing.has(i), resting: (i: number) => !falling.has(i), setCursor() {}, select: (i: number) => { selected = i; }, selected: () => selected, cellAt: (x: number, y: number) => x < 0 || y < 0 ? -1 : Math.floor(y / 100) * 4 + Math.floor(x / 100) };
  detach = attachInput(canvas, { renderer: () => renderer as never, blocked: () => false, size: { cols: 4, rows: 4, turn }, movable: (i) => i !== 15, move });
  const at = (type: string, x: number, y: number, pointerId = 1, pointerType = 'touch') => canvas.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y }), { pointerId, isPrimary: pointerId === 1, pointerType }));
  return { move, renderer, falling, landing, step: () => step(), at, tap: (x: number, y: number) => { at('pointerdown', x, y); at('pointerup', x, y); } };
}
const press = (key: string, repeat = false) => window.dispatchEvent(new KeyboardEvent('keydown', { key, repeat }));

test('a jewel is dragged to its neighbour, or tapped and then the neighbour', () => {
  const { move, at, tap } = board();
  at('pointerdown', 50, 50); at('pointermove', 80, 52); at('pointerup', 80, 52);
  expect(move).toHaveBeenLastCalledWith({ kind: 'swap', a: 0, b: 1 });
  tap(50, 50); tap(50, 150);
  expect(move).toHaveBeenLastCalledWith({ kind: 'swap', a: 0, b: 4 });
  expect(move).toHaveBeenCalledTimes(2);
});

test('a jewel the board has put down (undo, restart) is not swapped by the next tap', () => {
  const { move, renderer, tap } = board();
  tap(50, 50);
  renderer.select(-1);
  tap(150, 50);
  expect(move).not.toHaveBeenCalled();
  expect(renderer.selected()).toBe(1);
});

test('a second finger changes nothing', () => {
  const { move, renderer, at } = board();
  at('pointerdown', 50, 50, 1); at('pointerdown', 250, 250, 2); at('pointermove', 280, 250, 2); at('pointerup', 280, 250, 2); at('pointermove', 51, 50, 1);
  expect(move).not.toHaveBeenCalled();
  expect(renderer.selected()).toBe(0);
  at('pointermove', 90, 50, 1);
  expect(move).toHaveBeenCalledExactlyOnceWith({ kind: 'swap', a: 0, b: 1 });
});

test('a press whose end never came does not lock the board', () => {
  const { renderer, at } = board();
  at('pointerdown', 50, 50);
  at('pointerdown', 250, 250);
  expect(renderer.selected()).toBe(10);
});

test('a mouse without a button down drags nothing, though the end of its press was lost', () => {
  const { move, at } = board();
  at('pointerdown', 50, 50, 1, 'mouse'); at('pointermove', 90, 50, 1, 'mouse');
  expect(move).not.toHaveBeenCalled();
});

test('a key held down turns once', () => {
  const { move } = board(true);
  press('ArrowUp'); press(' '); press(' ', true); press(' ', true);
  expect(move).toHaveBeenCalledOnce();
});

test('the keys swap', () => {
  const { move } = board();
  for (const k of ['ArrowDown', ' ', 'ArrowRight']) press(k);
  expect(move.mock.calls).toEqual([[{ kind: 'swap', a: 5, b: 6 }]]);
});

test('a drag beyond the edge does nothing, nor does a jewel that cannot be moved', () => {
  const { move, at } = board();
  at('pointerdown', 50, 150); at('pointermove', 5, 150); at('pointerup', 5, 150);
  at('pointerdown', 350, 350); at('pointermove', 250, 350); at('pointerup', 250, 350);
  expect(move).not.toHaveBeenCalled();
});

test('a tap turns a block', () => {
  const { move, tap } = board(true);
  tap(150, 150);
  expect(move.mock.calls).toEqual([[{ kind: 'turn', at: 5 }]]);
});

test('while jewels fall, those at rest are swapped; one that is held is swapped once it has landed, from where it lies then', () => {
  const { move, renderer, falling, at, tap } = board();
  falling.add(2).add(6);
  at('pointerdown', 50, 50); at('pointermove', 90, 50); at('pointerup', 90, 50);
  expect(move).toHaveBeenLastCalledWith({ kind: 'swap', a: 0, b: 1 });
  tap(250, 50);
  expect(renderer.selected()).toBe(-1);
  tap(150, 50); tap(250, 50);
  expect(move).toHaveBeenCalledTimes(1);
  at('pointerdown', 50, 50);
  falling.add(0); at('pointermove', 90, 50);
  expect(move).toHaveBeenCalledTimes(1);
  falling.clear(); renderer.select(4); at('pointermove', 91, 50);
  expect(move).toHaveBeenLastCalledWith({ kind: 'swap', a: 4, b: 5 });
});

test('a swipe that is over before its jewels have come to rest is made once they have, soon enough', () => {
  vi.useFakeTimers();
  try {
    const { move, falling, landing, step, renderer, at, tap } = board();
    const swipe = () => { at('pointerdown', 50, 50); at('pointermove', 90, 50); at('pointerup', 90, 50); };
    falling.add(1); swipe(); // the neighbour is busy
    expect(move).not.toHaveBeenCalled();
    falling.clear(); step();
    expect(move).toHaveBeenLastCalledWith({ kind: 'swap', a: 0, b: 1 });
    falling.add(0); landing.add(0); swipe(); // the jewel itself is landing
    expect(move).toHaveBeenCalledTimes(1);
    falling.clear(); landing.clear(); step();
    expect(move).toHaveBeenCalledTimes(2);
    falling.add(1); swipe(); vi.advanceTimersByTime(600); falling.clear(); step(); // too late
    expect(move).toHaveBeenCalledTimes(2);
    expect(renderer.selected()).toBe(-1);
    falling.add(0); swipe(); falling.clear(); step(); // it was being cleared: nothing to hold
    expect(move).toHaveBeenCalledTimes(2);
    tap(50, 50); falling.add(1); landing.add(1); tap(150, 50); falling.clear(); step(); // tapped one after the other
    expect(move).toHaveBeenCalledTimes(3);
  } finally { vi.useRealTimers(); }
});

test('a block that is tapped before it has come to rest turns once it has', () => {
  const { move, falling, step, tap } = board(true);
  falling.add(6); tap(150, 150);
  expect(move).not.toHaveBeenCalled();
  falling.clear(); step();
  expect(move.mock.calls).toEqual([[{ kind: 'turn', at: 5 }]]);
});
