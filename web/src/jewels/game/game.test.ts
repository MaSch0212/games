import { describe, expect, it } from 'vitest';
import renderer from './renderer.js?raw';
import { initialState, loadLevel, play } from '../core/engine.js';
import { parseCell } from '../core/cells.js';
import { outline, paintCell } from './jewel-art.js';
import { MOVE_SOUNDS, STEP_SOUNDS } from './sounds';

describe('the jewels', () => {
  it('have seven outlines, all different', () => {
    const path = (c: number) => { const out: string[] = []; outline(new Proxy({}, { get: (_, k) => (...a: number[]) => out.push(String(k) + a.map((n) => n.toFixed(2))) }) as never, c); return out.join(' '); };
    expect(new Set([1, 2, 3, 4, 5, 6, 7].map(path)).size).toBe(7);
  });
});

describe('what stands in a cell', () => {
  const gradient = { addColorStop() {} };
  const ctx = () => new Proxy({} as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => gradient) });
  it.each(['a.', 'ae', 'bb', 'cu', 'P.', 'dl', 'ex', 'fy', 'gt', 'aC', 'K.', 'S1', 'S3', 'T1', 'T3'])('%s can be drawn', (text) => expect(() => paintCell(ctx() as never, parseCell(text))).not.toThrow());
});

describe('sounds', () => {
  it('every part of a step has one, or a reason for none', () => {
    const L = loadLevel({ rows: ['c.d.a.', 'a.a.c.'], refill: false });
    const step = play(L, initialState(L), { kind: 'swap', a: 2, b: 5 })!.steps[0]!;
    expect(Object.keys(step).filter((k) => !(k in STEP_SOUNDS))).toEqual([]);
  });
  it('the renderer plays them', () => {
    for (const [k, rule] of Object.entries({ ...STEP_SOUNDS, ...MOVE_SOUNDS })) if ('sfx' in rule) expect(renderer, k).toContain(`sound('${rule.sfx}'`);
  });
});
