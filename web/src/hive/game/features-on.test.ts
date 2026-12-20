import { expect, test } from 'vitest';
import levels from '../../../../server/internal/catalog/data/hive.json';
import { parse } from '../core/rules.js';
import type { HiveLevel } from '../levels';
import { featuresOn } from './features-on';

test('a level on octagons or blocks names its tiling first (its help card comes first); hexagons none', () => {
  for (const [slot, first] of [['oct-intro', 'oct'], ['blocks-intro', 'blocks']]) {
    const def = (levels as unknown as HiveLevel[]).find((l) => (l as { slot?: string }).slot === slot)!;
    expect(featuresOn(parse(def), def)[0]).toBe(first);
  }
  const hex = (levels as unknown as HiveLevel[])[0];
  expect(featuresOn(parse(hex), hex)).not.toContain('hex');
});
