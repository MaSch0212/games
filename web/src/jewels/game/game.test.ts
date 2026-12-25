import { afterEach, describe, expect, it, vi } from 'vitest';
import renderer from './renderer.js?raw';
import { initialState, loadLevel, play } from '../core/engine.js';
import { attachInput } from './input';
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

describe('input', () => {
  let stop = () => {};
  afterEach(() => { stop(); document.body.innerHTML = ''; });
  /** A board of 4 × 4 cells, 100 px each. */
  function board(turn = false) {
    const canvas = document.body.appendChild(document.createElement('canvas')), move = vi.fn();
    const r = { finish: vi.fn(), select: vi.fn(), setCursor: vi.fn(), cellAt: (x: number, y: number) => (x < 0 || y < 0 || x >= 400 || y >= 400 ? -1 : Math.floor(y / 100) * 4 + Math.floor(x / 100)) };
    stop = attachInput(canvas, { renderer: () => r as never, blocked: () => false, size: { cols: 4, rows: 4, turn }, movable: (i) => i !== 0, move });
    const at = (type: string, x: number, y: number) => canvas.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, button: 0 }), { pointerId: 1, pointerType: 'touch' }));
    const key = (k: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
    return { move, at, key };
  }
  const right = { kind: 'swap', a: 5, b: 6 };
  it('a drag swaps', () => { const b = board(); b.at('pointerdown', 150, 150); b.at('pointermove', 190, 155); b.at('pointerup', 190, 155); expect(b.move.mock.calls).toEqual([[right]]); });
  it('two taps swap', () => { const b = board(); for (const x of [150, 250]) { b.at('pointerdown', x, 150); b.at('pointerup', x, 150); } expect(b.move.mock.calls).toEqual([[right]]); });
  it('the keys swap', () => { const b = board(); for (const k of ['ArrowDown', ' ', 'ArrowRight']) b.key(k); expect(b.move.mock.calls).toEqual([[right]]); });
  it('a drag beyond the edge does nothing, nor does a jewel that cannot be moved', () => {
    const b = board();
    b.at('pointerdown', 50, 150); b.at('pointermove', 5, 150); b.at('pointerup', 5, 150);
    b.at('pointerdown', 50, 50); b.at('pointermove', 150, 50); b.at('pointerup', 150, 50);
    expect(b.move).not.toHaveBeenCalled();
  });
  it('a tap turns a block', () => { const b = board(true); b.at('pointerdown', 150, 150); b.at('pointerup', 150, 150); expect(b.move.mock.calls).toEqual([[{ kind: 'turn', at: 5 }]]); });
});
