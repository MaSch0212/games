// Where the renderer puts the comb: in the room between what lies over it, and movable far enough to get any cell there.
import { expect, test } from 'vitest';
import { previewHoliday, setHolidaysOn } from '../../shared/holiday';
import { deco, outfit } from '../../crates/game/paint.js';
import { parse } from '../core/rules.js';
import { LEVELS } from '../levels';
import { createRenderer } from './renderer.js';

const def = [...LEVELS].sort((a, b) => b.rows.join('').length - a.rows.join('').length)[0], board = parse(def);
const show = (width: number, height: number) => createRenderer(document.createElement('canvas'), { clientWidth: width, clientHeight: height } as HTMLDivElement, board);
const cells = (r: ReturnType<typeof show>) => Array.from({ length: board.n }, (_, c) => r.pointOf(c));
const room = { top: 60, right: 0, bottom: 74, left: 0 };

test('at rest every cell is in the room', () => {
  const r = show(390, 844);
  r.setInsets(room);
  for (const [x, y] of cells(r)) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(390); expect(y).toBeGreaterThan(60); expect(y).toBeLessThan(770); }
  r.destroy();
});

test('on a phone the honey sign keeps its corner free', () => {
  const r = show(390, 844);
  r.setInsets(room);
  r.setSign({ x: 10, bottom: 92, height: 48 });
  const sign = r.signBox();
  expect([sign.left, sign.bottom, sign.bottom - sign.top]).toEqual([10, 752, 48]);
  for (const [x, y] of cells(r)) expect(x < sign.right && y > sign.top, `${x},${y}`).toBe(false);
  r.setMirror(true);
  expect(r.signBox().right).toBe(380);
  r.destroy();
});

test('on a tablet and a desktop Pim is large, and at rest no cell is under him or his sign', () => {
  for (const [w, h] of [[820, 1180], [1180, 820], [1440, 900]]) {
    const r = show(w, h);
    r.setInsets({ top: 88, right: 0, bottom: 0, left: 0 });
    const sign = r.signBox();
    expect(sign.right - sign.left, `${w}`).toBeGreaterThan(170);
    for (const [x, y] of cells(r)) expect(x < sign.right && y > sign.top, `${w}: ${x},${y}`).toBe(false);
    r.destroy();
  }
});

test('enlarged, any cell can be moved into the room', () => {
  const r = show(390, 844);
  r.setInsets(room);
  r.zoomAt(195, 400, 9);
  for (const [dx, dy] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    r.pan(dx * 9999, dy * 9999);
    const at = cells(r);
    if (dy > 0) expect(Math.min(...at.map((p) => p[1]))).toBeGreaterThan(60); else expect(Math.max(...at.map((p) => p[1]))).toBeLessThan(770);
    if (dx > 0) expect(Math.min(...at.map((p) => p[0]))).toBeGreaterThan(0); else expect(Math.max(...at.map((p) => p[0]))).toBeLessThan(390);
  }
  r.destroy();
});

test('a tip names its cells and its clues, on cells and beside the comb', () => {
  const r = show(390, 844);
  r.setInsets(room);
  r.setTip({ cell: 3, from: ['c5', 'l0'] });
  const boxes = r.tipBoxes(), holds = (c: number) => { const [x, y] = r.pointOf(c); return boxes.some((b: { left: number; right: number; top: number; bottom: number }) => b.left < x && b.right > x && b.top < y && b.bottom > y); };
  expect(boxes).toHaveLength(board.lines.length ? 3 : 2);
  expect([holds(3), holds(5)]).toEqual([true, true]);
  r.destroy();
});

test('the honey sign is a clue to press, before any cell behind it, and counts every cap', () => {
  const r = show(390, 844), open = Uint8Array.from(board.open);
  r.setInsets(room);
  r.setSign({ x: 10, bottom: 92, height: 48 });
  const s = r.signBox();
  r.zoomAt(195, 400, 9);
  expect(r.hitAt((s.left + s.right) / 2, (s.top + s.bottom) / 2)).toEqual({ kind: 'sign' });
  expect(r.hitAt(s.right + 30, s.top - 60)?.kind).not.toBe('sign');
  const caps = () => Array.from(open, (o, c) => (o ? -1 : c)).filter((c) => c >= 0);
  expect([...r.countedBy(['t'])]).toEqual(caps());
  open[caps()[0]] = 1; r.load({ open, mistakes: 0 }); // one opened is counted no more
  expect([...r.countedBy(['t'])]).toEqual(caps());
  r.destroy();
});

test('it knows whether the comb lies behind something', () => {
  const r = show(390, 844);
  r.setInsets(room);
  const [x, y] = r.pointOf(0);
  expect(r.behind({ left: 0, top: 0, right: 390, bottom: 30 })).toBe(false);
  expect(r.behind({ left: x - 2, top: y - 2, right: x + 2, bottom: y + 2 })).toBe(true);
  r.destroy();
});

test('the editor frames the whole board under a card that lies over its top', () => {
  const r = show(390, 844);
  r.setInsets(room);
  r.frameView(board.pos, 100);
  for (const [x, y] of cells(r)) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(390); expect(y).toBeGreaterThan(160); expect(y).toBeLessThan(770); }
  r.destroy();
});

test('dressed anew, the board follows the holiday switch: looks, outfit and place', () => {
  previewHoliday('christmas');
  try {
    const r = show(1440, 900), festive = cells(r);
    expect([deco(), outfit()]).toEqual(['christmas', 'santa']);
    setHolidaysOn(false);
    r.dress();
    expect([deco(), outfit()]).toEqual([null, null]);
    const plain = show(1440, 900);
    expect(cells(r)).toEqual(cells(plain));
    setHolidaysOn(true);
    r.dress();
    expect(cells(r)).toEqual(festive);
    r.destroy(); plain.destroy();
  } finally { setHolidaysOn(true); previewHoliday(null); }
});
