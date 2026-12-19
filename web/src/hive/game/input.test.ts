import { describe, expect, it } from 'vitest';
import { createGestures } from './input';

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
    g.down(1, 10, 10, 0, 0, 'touch'); g.move(1, 30, 10, 50); g.move(1, 40, 15, 80); g.up(1, 40, 15, 100);
    expect(log).toEqual(['pan 20,0', 'pan 10,5']);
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
