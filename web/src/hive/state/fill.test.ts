// What the editor's Generate asks for, from the dialog's options.
import { expect, test } from 'vitest';
import type { GenerateOptions } from '../../shared/edit/GenerateDialog';
import { wishOf } from './fill';

const mix = (o: Partial<GenerateOptions> = {}): GenerateOptions => ({ mode: 'mix', off: [], pick: [], range: [0, 4], ...o });
const many = (o: GenerateOptions) => Array.from({ length: 300 }, () => wishOf(o));

test('the tier is one of the range, which counts from 0', () => {
  expect(new Set(many(mix({ range: [1, 2] })).map((w) => w.tier))).toEqual(new Set([2, 3]));
});

test('only my pick: all of it and nothing else', () => {
  expect(wishOf(mix({ mode: 'pick', off: ['line'], pick: ['radius', 'patch'], range: [3, 3] }))).toEqual({ tier: 4, feats: ['radius', 'patch'] });
});

test('surprise me: nothing that is off, and no lines of any kind without line clues', () => {
  const feats = new Set(many(mix({ off: ['line', 'patch'], range: [4, 4] })).flatMap((w) => w.feats));
  expect(feats.size).toBeGreaterThan(0);
  for (const f of ['line', 'lineRun', 'hole', 'patch', 'count']) expect(feats.has(f), f).toBe(false);
});
