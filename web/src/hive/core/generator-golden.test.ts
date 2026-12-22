import { expect, test } from 'vitest';
import { goldenLevels, goldenShapes } from '../../../../tools/hive/golden.mjs';
import golden from './generator.golden.json';

// hexagon levels never change: built levels, their ids and the server's future daily levels rest on them
// (ten levels made without a time limit: about 2.5 s alone, past vitest's 5 s when the whole suite runs beside it)
test('hexagon levels come out as they always did', () => {
  expect(goldenLevels()).toEqual(golden.levels);
}, 30_000);

test('hexagon comb shapes come out as they always did', () => {
  expect(goldenShapes()).toEqual(golden.shapes);
});
