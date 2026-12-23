import { expect, test } from 'vitest';
import { initialState, loadLevel, shoot, swapped } from '../core/engine.js';
import { replay, shotStep, undoStep } from './replay';

const L = loadLevel({ rows: ['aabbccaabb', 'aabbccaab', 'ccaabbccaa'], seed: 7, shots: 12 } as never);

test('shots and swaps played again lead to the same board and the same undo history', () => {
  let s = initialState(L);
  const history = [], steps: string[] = [];
  for (const [deg, swap] of [[80, false], [100.5, true], [60, false]] as const) {
    if (swap) { s = swapped(s); steps.push('s'); }
    history.push(s);
    s = shoot(L, s, deg)!.state;
    steps.push(shotStep(deg, null));
  }
  const back = replay(L, steps)!;
  expect(back.state).toEqual(s);
  expect(back.history).toEqual(history);
  expect(back.swapped).toBe(true);
});

test('an undo takes back the last shot and what was swapped since, not the swap before it', () => {
  expect(undoStep(['s', '80', 's'])).toEqual(['s']);
  expect(undoStep(['80', 's', '90:blast'])).toEqual(['80', 's']);
});

test('steps that do not fit are refused', () => {
  for (const bad of [['x'], ['80:nothing'], ['400'], [3], 'ab', null]) expect(replay(L, bad)).toBeNull();
});
