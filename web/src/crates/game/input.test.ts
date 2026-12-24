import { afterEach, expect, test, vi } from 'vitest';
import { bindInput } from './input';
import type { Dir } from './session';

let unbind = () => {};
afterEach(() => { unbind(); document.body.innerHTML = ''; vi.useRealTimers(); });

function setup(front: 'board' | 'win' = 'board', quiet = 0) {
  unbind();
  document.body.innerHTML = '<div id="stage"><canvas></canvas></div><div class="controls"><button>Undo</button></div>';
  const moves: Dir[] = [];
  unbind = bindInput(document.querySelector('canvas')!, {
    front: () => front, move: (d) => moves.push(d), togglePull() {}, undo() {}, restart() {}, tip() {},
    player: () => ({ x: 100, y: 100, tile: 40 }),
  }, quiet);
  return moves;
}

// jsdom has no PointerEvent: a MouseEvent with the pointer fields added does the job
function pointer(type: string, target: Element, x: number, y: number) {
  const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
  Object.assign(e, { pointerId: 1, isPrimary: true, pointerType: 'touch' });
  target.dispatchEvent(e);
}
function swipe(target: Element, path: [number, number][]) {
  pointer('pointerdown', target, ...path[0]);
  for (const p of path.slice(1)) pointer('pointermove', target, ...p);
  pointer('pointerup', target, ...path[path.length - 1]);
}

test('a swipe anywhere on the screen takes exactly one step, however long it is', () => {
  const moves = setup();
  swipe(document.getElementById('stage')!, [[10, 300], [40, 300], [120, 300], [400, 310]]);
  swipe(document.body, [[200, 500], [200, 470], [200, 100]]);
  expect(moves).toEqual(['right', 'up']);
});

test('short wiggles, swipes that start on a button and swipes behind a dialog do nothing', () => {
  const moves = setup();
  swipe(document.body, [[200, 200], [215, 210]]);
  swipe(document.querySelector('button')!, [[200, 200], [300, 200]]);
  expect(moves).toEqual([]);
  const behindDialog = setup('win');
  swipe(document.body, [[200, 200], [300, 200]]);
  expect(behindDialog).toEqual([]);
});

test('just after the board came, a second tap on the button that led to it is none on the board', () => {
  vi.useFakeTimers();
  const moves = setup('board', 350), canvas = document.querySelector('canvas')!;
  swipe(canvas, [[100, 180]]);
  expect(moves).toEqual([]);
  vi.advanceTimersByTime(360);
  swipe(canvas, [[100, 180]]);
  expect(moves).toEqual(['down']);
  vi.useRealTimers();
});

test('a tap on the board steps toward the tapped side of the player', () => {
  const moves = setup();
  const canvas = document.querySelector('canvas')!;
  swipe(canvas, [[100, 180]]);
  swipe(canvas, [[105, 102]]); // on the player itself
  swipe(document.body, [[20, 100]]); // a tap off the board
  expect(moves).toEqual(['down']);
});

test('swipe and hold keeps walking until the finger lifts; a finger still moving is not holding', () => {
  vi.useFakeTimers();
  const moves = setup();
  const stage = document.getElementById('stage')!;
  pointer('pointerdown', stage, 10, 300);
  pointer('pointermove', stage, 60, 300);
  expect(moves).toEqual(['right']);
  for (let x = 90; x <= 330; x += 30) { pointer('pointermove', stage, x, 300); vi.advanceTimersByTime(200); }
  expect(moves).toEqual(['right']);
  vi.advanceTimersByTime(200 + 3 * 150); // the rest of the 400 ms, then three steps
  expect(moves).toEqual(['right', 'right', 'right', 'right']);
  pointer('pointermove', stage, 400, 260); // moving while walking changes nothing
  pointer('pointerup', stage, 400, 260);
  vi.advanceTimersByTime(1000);
  expect(moves.length).toBe(4);
});
