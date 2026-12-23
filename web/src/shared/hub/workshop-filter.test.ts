import { expect, test } from 'vitest';
import { filtered, filtering, NO_FILTER, reset, type WorkshopFilter } from './workshop-filter';

type L = { id: string; name: string; author: string; tier: number; stars: number };
const LEVELS: L[] = [ // newest first
  { id: 'a', name: 'Corner trouble', author: 'Lena', tier: 3, stars: 0 },
  { id: 'b', name: 'Two ways out', author: 'José', tier: 1, stars: 3 },
  { id: 'c', name: 'Lena’s maze', author: 'Jonas', tier: 5, stars: 2 },
  { id: 'd', name: 'Snowed in', author: 'Jonas', tier: 3, stars: 1 },
];
const left = (part: Partial<WorkshopFilter>) =>
  filtered(LEVELS, { ...NO_FILTER, ...part }, (l) => ({ ...l, solved: () => l.stars > 0, misses: () => l.stars < 3 })).map((l) => l.id).join('');

test('the search looks at names and players, whatever the case and the accents, and wants every word', () => {
  expect(left({ text: 'LENA' })).toBe('ac');
  expect(left({ text: 'jose' })).toBe('b');
  expect(left({ text: ' jonas  snow ' })).toBe('d');
  expect(left({ text: 'nobody' })).toBe('');
});

test('difficulty and the own result narrow the list', () => {
  expect(left({})).toBe('abcd');
  expect(left({ tiers: [2, 4] })).toBe('acd');
  expect(left({ result: 'unsolved' })).toBe('a');
  expect(left({ result: 'solved' })).toBe('bcd');
  expect(left({ result: 'stars' })).toBe('acd'); // as on the Levels tab: those not solved have no 3 stars either
  expect(left({ tiers: [2, 2], result: 'solved' })).toBe('d');
});

test('equally hard levels stay newest first', () => {
  expect(left({ order: 'easy' })).toBe('badc');
  expect(left({ order: 'hard' })).toBe('cadb');
});

test('the search is no filter, and Reset leaves it', () => {
  expect(filtering({ ...NO_FILTER, text: 'x' })).toBe(false);
  expect(filtering({ ...NO_FILTER, order: 'easy' })).toBe(true);
  expect(reset({ text: 'x', tiers: [1, 2], result: 'solved', order: 'hard' })).toEqual({ ...NO_FILTER, text: 'x' });
});
