import { expect, test } from 'vitest';
import { createPim } from './pim';

/** Takes every drawing call and draws nothing. */
const nothing: unknown = new Proxy(() => {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nothing), set: () => true, apply: () => nothing });

test('his canvas is a square at every size, also where a new one is as wide as he needs already', () => {
  for (let tile = 20; tile < 90; tile += 0.25) {
    const canvas = document.createElement('canvas'), pim = createPim();
    canvas.getContext = (() => nothing) as never;
    pim.place([1, 1], tile);
    pim.draw(canvas, 0, 2, (x, y) => [x, y]);
    expect([canvas.height, canvas.style.width], `${tile}`).toEqual([canvas.width, `${canvas.width / 2}px`]);
  }
});
