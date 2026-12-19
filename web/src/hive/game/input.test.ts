import { describe, expect, it } from 'vitest';
import { createGestures, gameKey, mouseButton } from './input';

function rig() {
  const log: string[] = [];
  const g = createGestures({
    tap: (x, y, button) => log.push(`tap ${x},${y} ${button}`),
    pan: (dx, dy) => log.push(`pan ${dx},${dy}`),
    pinch: (_x, _y, f) => log.push(`pinch ${f.toFixed(2)}`),
    holdStart: (x, y) => log.push(`hold ${x},${y}`),
    holdEnd: () => log.push('release'),
  });
  return { g, log };
}

describe('hive gestures', () => {
  it('a quick press without moving is a tap, with its button', () => {
    const { g, log } = rig();
    g.down(1, 10, 10, 0, 0, 'mouse'); g.up(1, 11, 10, 120);
    g.down(1, 10, 10, 2, 200, 'mouse'); g.up(1, 10, 10, 260);
    expect(log).toEqual(['tap 10,10 0', 'tap 10,10 2']);
  });

  it('a drag pans and is no tap', () => {
    const { g, log } = rig();
    g.down(1, 10, 10, 0, 0, 'touch'); g.move(1, 40, 10, 50); g.move(1, 50, 15, 80); g.up(1, 50, 15, 100);
    expect(log).toEqual(['pan 30,0', 'pan 10,5']);
  });

  it('a mouse that slips a little while clicking still opens the cell', () => {
    const { g, log } = rig();
    g.down(1, 10, 10, 0, 0, 'mouse'); g.move(1, 20, 14, 40); g.up(1, 20, 14, 80);
    expect(log).toEqual(['tap 10,10 0']);
  });

  it('a finger gets more room than a mouse before the board moves', () => {
    const { g, log } = rig();
    g.down(1, 10, 10, 0, 0, 'touch'); g.move(1, 28, 10, 40); g.up(1, 28, 10, 80);
    g.down(1, 10, 10, 0, 100, 'mouse'); g.move(1, 28, 10, 140); g.up(1, 28, 10, 180);
    expect(log).toEqual(['tap 10,10 0', 'pan 18,0']);
  });

  it('a press held long shows a hint while held, and is no tap', () => {
    const { g, log } = rig();
    g.down(1, 10, 10, 0, 0, 'touch'); g.tick(500); g.up(1, 10, 10, 900);
    expect(log).toEqual(['hold 10,10', 'release']);
  });

  it('two fingers pinch; lifting them opens nothing', () => {
    const { g, log } = rig();
    g.down(1, 0, 0, 0, 0, 'touch'); g.down(2, 100, 0, 0, 10, 'touch');
    g.move(2, 200, 0, 40);
    g.up(2, 200, 0, 60); g.up(1, 0, 0, 70);
    expect(log.some((l) => l.startsWith('pinch 2.00'))).toBe(true);
    expect(log.some((l) => l.startsWith('tap'))).toBe(false);
  });
});

it('the middle button (button -1) pans from the start', () => {
  const { g, log } = rig();
  g.down(1, 10, 10, -1, 0, 'mouse'); g.move(1, 12, 10, 20); g.up(1, 12, 10, 40);
  expect(log).toEqual(['pan 2,0']);
});

describe('mouseButton', () => {
  const ev = (o: Partial<PointerEvent>) => ({ pointerType: 'mouse', button: 0, shiftKey: false, ctrlKey: false, ...o }) as PointerEvent;
  it('left is 0, right is 2, middle or Shift pans (-1)', () => {
    expect(mouseButton(ev({}))).toBe(0);
    expect(mouseButton(ev({ button: 2 }))).toBe(2);
    expect(mouseButton(ev({ button: 1 }))).toBe(-1);
    expect(mouseButton(ev({ shiftKey: true }))).toBe(-1);
  });
  it('Ctrl+click (a Mac right click) says empty', () => {
    expect(mouseButton(ev({ ctrlKey: true }))).toBe(2);
  });
  it('the back and forward buttons do nothing', () => {
    expect(mouseButton(ev({ button: 3 }))).toBeNull();
    expect(mouseButton(ev({ button: 4 }))).toBeNull();
  });
  it('a finger is always a tap (0)', () => {
    expect(mouseButton(ev({ pointerType: 'touch', ctrlKey: true }))).toBe(0);
  });
});

describe('gameKey', () => {
  const key = (k: string, target: Partial<HTMLElement> = { tagName: 'BODY' }, o: Partial<KeyboardEvent> = {}) =>
    ({ key: k, target, ctrlKey: false, metaKey: false, altKey: false, ...o }) as unknown as KeyboardEvent;
  const noDialog = () => false, dialog = () => true;
  it('takes its own keys on the page', () => {
    expect(gameKey(key(' '), noDialog)).toBe(true);
    expect(gameKey(key('r'), noDialog)).toBe(true);
  });
  it('leaves Tab to the page', () => {
    expect(gameKey(key('Tab'), noDialog)).toBe(false);
  });
  it('leaves keys on a focused button or field alone', () => {
    expect(gameKey(key(' ', { tagName: 'BUTTON' }), noDialog)).toBe(false);
    expect(gameKey(key('r', { tagName: 'INPUT' }), noDialog)).toBe(false);
  });
  it('takes nothing while a dialog of the app is open, or with Ctrl', () => {
    expect(gameKey(key('r'), dialog)).toBe(false);
    expect(gameKey(key('r', undefined, { ctrlKey: true }), noDialog)).toBe(false);
  });
});
