import { expect, test } from 'vitest';
import { FEATURES, featuresFor } from './features.js';
import { makeRng } from './random.js';

const kinds = (f: string[]) => [f.includes('line'), f.includes('together') || f.includes('apart'), f.includes('radius'), f.includes('hidden'), f.includes('patch'), f.includes('lineRun'), f.includes('hole')].filter(Boolean).length;

test('a drawn Easy level has counts and one simple kind of clue, never radius counts, patches, hidden counts, line runs or holes', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) {
    const f = featuresFor(1, FEATURES, makeRng(seed));
    expect(f[0]).toBe('count');
    expect(kinds(f)).toBe(1);
    for (const x of ['radius', 'patch', 'hidden', 'lineRun', 'hole']) expect(f).not.toContain(x);
    seen.add(f.slice(1).join('+'));
  }
  expect([...seen].sort()).toEqual(['line', 'together+apart']);
  // only what was asked: one run mark stays one
  expect(featuresFor(1, ['count', 'radius', 'apart'], makeRng(1))).toEqual(['count', 'apart']);
  expect(featuresFor(1, ['count', 'radius'], makeRng(1))).toEqual(['count']);
});

test('a drawn Medium level has three kinds at most; line runs and hole clues bring line clues along', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const f = featuresFor(2, FEATURES, makeRng(seed));
    expect(kinds(f)).toBe(3);
    if (f.includes('lineRun') || f.includes('hole')) expect(f).toContain('line');
  }
  expect(featuresFor(2, ['count', 'line', 'patch'], makeRng(3))).toEqual(['count', 'line', 'patch']);
});

test('from Hard on a level keeps every clue asked for', () => {
  for (const tier of [3, 4, 5]) expect(featuresFor(tier, FEATURES, makeRng(1))).toEqual(FEATURES);
});
