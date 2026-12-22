// The variation of every tip on every level of the test pack: slow, so in a file of its own (files run side by side).
import { expect, test } from 'vitest';
import { newPlay } from './game.js';
import { parse } from './rules.js';
import pack from '../dev/pack.json';
import { findTip, TECHS, tipVariant, VARIANTS } from './tips.js';

test('every tip is one of the variations the guide has an example for, on every level of the test pack', () => {
  expect(Object.keys(VARIANTS).sort()).toEqual([...TECHS].sort());
  const seen = new Set<string>();
  for (const l of pack as any[]) {
    const board = parse(l), open = Uint8Array.from(newPlay(board).open);
    for (let tip = findTip(board, open); tip; tip = findTip(board, open)) {
      const v = tipVariant(board, open, tip);
      if (v === null) expect(tip.tech, l.id).toBe('inside'); // (told by a run mark, not by the counts: tips.test.ts)
      else expect(VARIANTS[tip.tech as keyof typeof VARIANTS], `${l.id} ${tip.tech}`).toContain(v);
      seen.add(`${tip.tech}.${v}`);
      open[tip.cell] = 1;
    }
  }
  // (the pack's levels ask for most of them: the variations are not names for cases that never come up)
  expect(seen.size).toBeGreaterThanOrEqual(12);
}, 60_000); // (a tip at every move of every level: some 12 s on a desktop, over 30 s on a CI runner)
