import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { strokes, type StrokeOptions } from './strokes';

let el: HTMLElement, stop: () => void, log: string[], does: ReturnType<StrokeOptions['down']>;
beforeEach(() => {
  el = document.body.appendChild(document.createElement('canvas'));
  log = []; does = 'draw';
  const at = (p: { x: number; y: number }) => `${p.x},${p.y}`;
  stop = strokes(el, {
    down: (p) => { log.push(`down ${at(p)}${p.erase ? ' erase' : ''}`); return does; }, move: (p) => log.push(`move ${at(p)}`), up: (p) => log.push(`up ${at(p)}`), cancel: () => log.push('cancel'),
    tap: (p) => log.push(`tap ${at(p)}`), pan: (x, y) => log.push(`pan ${x},${y}`), zoom: (_x, _y, f) => log.push(`zoom ${f.toFixed(2)}`), hover: (p) => log.push(p ? `hover ${at(p)}` : 'left'),
  });
});
afterEach(() => { stop(); el.remove(); });

const fire = (type: string, x: number, y: number, o: { id?: number; by?: string; button?: number; buttons?: number } = {}) => {
  const e = new MouseEvent(`pointer${type}`, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: o.button ?? 0, buttons: o.buttons ?? 1 });
  for (const [k, v] of Object.entries({ pointerId: o.id ?? 1, pointerType: o.by ?? 'touch' })) Object.defineProperty(e, k, { value: v });
  el.dispatchEvent(e);
};

test('one finger draws from the press to the end', () => {
  fire('down', 5, 5); fire('move', 9, 5); fire('up', 9, 6);
  expect(log).toEqual(['down 5,5', 'move 9,5', 'up 9,6']);
});

test('a fast drag draws all along its way', () => {
  fire('down', 5, 5); fire('move', 17, 5); fire('move', 17, 14);
  expect(log).toEqual(['down 5,5', 'move 11,5', 'move 17,5', 'move 17,9.5', 'move 17,14']);
});

test('two fingers zoom and move and never draw, nor does the one that stays', () => {
  fire('down', 0, 0); fire('move', 2, 0);
  fire('down', 10, 0, { id: 2 });
  expect(log).toEqual(['down 0,0', 'move 2,0', 'cancel']);
  log.length = 0;
  fire('move', 18, 0, { id: 2 });
  expect(log).toEqual(['pan 4,0', 'zoom 2.00']);
  log.length = 0;
  fire('up', 18, 0, { id: 2 }); fire('move', 30, 30); fire('up', 30, 30);
  expect(log).toEqual([]);
  fire('down', 1, 1); fire('up', 1, 1);
  expect(log).toEqual(['down 1,1', 'up 1,1']);
});

test('a palm beside the pen does nothing, whichever came first', () => {
  fire('down', 5, 5, { by: 'pen', id: 7 }); fire('down', 50, 50); fire('move', 60, 50); fire('move', 6, 5, { by: 'pen', id: 7 }); fire('up', 60, 50); fire('up', 6, 5, { by: 'pen', id: 7 });
  expect(log).toEqual(['down 5,5', 'move 6,5', 'up 6,5']);
  log.length = 0;
  fire('down', 50, 50); fire('down', 5, 5, { by: 'pen', id: 7 }); fire('move', 51, 50); fire('up', 5, 5, { by: 'pen', id: 7 }); fire('up', 51, 50);
  expect(log).toEqual(['down 50,50', 'cancel', 'down 5,5', 'up 5,5']);
});

test('the right button and the pen turned round erase, the middle button moves the board', () => {
  fire('down', 1, 1, { by: 'mouse', button: 2, buttons: 2 }); fire('up', 1, 1, { by: 'mouse', button: 2, buttons: 0 });
  fire('down', 2, 2, { by: 'pen', button: 5, buttons: 32 }); fire('up', 2, 2, { by: 'pen', button: 5, buttons: 0 });
  expect(log).toEqual(['down 1,1 erase', 'up 1,1', 'down 2,2 erase', 'up 2,2']);
  log.length = 0;
  fire('down', 3, 3, { by: 'mouse', button: 1, buttons: 4 }); fire('move', 8, 3, { by: 'mouse', buttons: 4 }); fire('up', 8, 3, { by: 'mouse', button: 1, buttons: 0 });
  expect(log).toEqual(['pan 5,0']);
});

test('a place that waits for a tap is moved by a drag', () => {
  does = 'tap';
  fire('down', 5, 5); fire('move', 8, 5); fire('up', 8, 5);
  expect(log).toEqual(['down 5,5', 'tap 5,5']);
  log.length = 0;
  fire('down', 5, 5); fire('move', 25, 5); fire('up', 25, 5);
  expect(log).toEqual(['down 5,5', 'pan 20,0']);
});

test('a stroke the system takes away is taken back', () => {
  fire('down', 5, 5); fire('cancel', 0, 0);
  expect(log).toEqual(['down 5,5', 'cancel']);
});

test('the mouse without a button hovers, and the wheel zooms without scrolling the page', () => {
  fire('move', 4, 4, { by: 'mouse', buttons: 0 }); fire('leave', 0, 0, { by: 'mouse', buttons: 0 });
  expect(log).toEqual(['hover 4,4', 'left']);
  const wheel = new WheelEvent('wheel', { deltaY: -100, cancelable: true });
  el.dispatchEvent(wheel);
  expect([wheel.defaultPrevented, log.at(-1)]).toEqual([true, 'zoom 1.15']);
});

test('nothing is heard any more once it is stopped', () => {
  const spy = vi.fn();
  stop(); stop = spy;
  fire('down', 5, 5);
  expect(log).toEqual([]);
});
