import { describe, expect, it } from 'vitest';
import renderer from './renderer.js?raw';
import { initialState, loadLevel, play } from '../core/engine.js';
import { outline } from './jewel-art.js';
import { MOVE_SOUNDS, STEP_SOUNDS } from './sounds';

describe('the jewels', () => {
  it('have seven outlines, all different', () => {
    const path = (c: number) => { const out: string[] = []; outline(new Proxy({}, { get: (_, k) => (...a: number[]) => out.push(String(k) + a.map((n) => n.toFixed(2))) }) as never, c); return out.join(' '); };
    expect(new Set([1, 2, 3, 4, 5, 6, 7].map(path)).size).toBe(7);
  });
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
