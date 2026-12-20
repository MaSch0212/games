import { expect, test } from 'vitest';
import { keyOf } from './checker';

test('the check key tells a tiling level from a hexagon level with the same rows', () => {
  const hex = { w: 3, h: 1, rows: ['eeh'], marks: ['nn.'], lines: [] as [number, number, string, string][] };
  expect(keyOf(hex)).toBe(JSON.stringify([3, 1, ['eeh'], ['nn.'], []]));
  expect(keyOf({ ...hex, tiling: 'blocks', blocks: ['...'] })).not.toBe(keyOf(hex));
});
