import { expect, test } from 'vitest';
// @ts-expect-error a tool, plain JS without types
import { goldenLevels, goldenShapes } from '../../../../tools/hive/golden.mjs';
import golden from './generator.golden.json';

// hexagon levels never change: built levels, their ids and the server's future daily levels rest on them
test('hexagon levels come out as they always did', () => {
  expect(goldenLevels()).toEqual(golden.levels);
});

test('hexagon comb shapes come out as they always did', () => {
  expect(goldenShapes()).toEqual(golden.shapes);
});
