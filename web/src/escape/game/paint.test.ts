import { expect, test } from 'vitest';
import { compile } from '../core/board.js';
import { apply, start } from '../core/play.js';
import { drawExit, viewOf } from './paint';

/** What is written on a canvas while `draw` runs. */
function texts(draw: (ctx: CanvasRenderingContext2D) => void): string[] {
  const out: string[] = [], other = new Proxy(() => {}, { get: () => () => {}, apply: () => other }) as unknown;
  draw(new Proxy({} as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (k === 'fillText' ? (s: string) => out.push(s) : () => other), set: (o, k: string, v) => { o[k] = v; return true; } }) as unknown as CanvasRenderingContext2D);
  return out;
}

test('an exit with a number counts down, and says 0 once it is shut for good', () => {
  const B = compile({ rows: ['#####', '#...A', '#####'], blocks: ['.....', '.A.B.', '.....'], kinds: ['A1', 'B1'], exits: ['A1x1'] });
  const S = start(B), after = apply(B, S, [1, B.W + 3, 1]);
  const said = (s: typeof S) => { const v = viewOf(B, s); return texts((g) => drawExit(g, v, v.exits[0]!, 40)); };
  expect([said(S), said(after)]).toEqual([['1'], ['0']]);
});
