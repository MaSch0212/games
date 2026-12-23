import { expect, test } from 'vitest';
import { shownOf } from './Collectors';
import { sectionAt, twoColumns } from './GameTab';
import { when } from './Overview';
import { almostThere, type Achievements, type Def } from './store';
import type { Collector, Collectors } from './sync';

const def = (id: string, goals: number[], hidden = false): Def => ({ id, game: 'crates', group: 'g', icon: 'star', hidden, tiers: goals.map((goal) => ({ medal: 'bronze', goal })), title: () => id, text: () => id });
const store = (of: Record<string, [value: number, earned: number]>) => ({ value: (id: string) => of[id]?.[0] ?? 0, earned: (id: string) => of[id]?.[1] ?? 0 }) as unknown as Achievements;

test('almost there: the closest first, only those begun, no secret ones and none that is complete', () => {
  const defs = [def('a', [10]), def('b', [5, 10]), def('begun-not', [10]), def('secret', [10], true), def('complete', [3]), def('c', [10]), def('d', [10])];
  const s = store({ a: [4, 0], b: [9, 1], secret: [9, 0], complete: [3, 1], c: [8, 0], d: [1, 0] });
  expect(almostThere(defs, 3, s).map((d) => d.id)).toEqual(['b', 'c', 'a']);
  expect(almostThere(defs, 3, store({}))).toEqual([]);
});

test('top collectors: the gap stands only where somebody is left out', () => {
  const p = (rank: number, me?: true): Collector => ({ rank, username: `${rank}`, achievements: 1, medals: { gold: 0, silver: 0, bronze: 1 }, me });
  const list = (n: number, me: number): Collectors => ({ count: n, entries: Array.from({ length: n }, (_, i) => p(i + 1, i + 1 === me || undefined)), me: null });
  const ranks = (c: Collectors) => shownOf(c).map((r) => (r === 'gap' ? r : r.rank));
  expect(ranks(list(20, 9))).toEqual([1, 2, 3, 'gap', 8, 9, 10]);
  expect(ranks(list(20, 5))).toEqual([1, 2, 3, 4, 5, 6]);
  expect(ranks(list(20, 1))).toEqual([1, 2, 3]);
  expect(ranks(list(1, 1))).toEqual([1]);
  expect(ranks({ count: 0, entries: [], me: null })).toEqual([]);
  expect(ranks({ ...list(5, 0), count: 300, me: p(300, true) })).toEqual([1, 2, 3, 'gap', 300]); // below the end of the list
});

test('the sections fill two columns evenly, each once, the first below the buttons', () => {
  expect(twoColumns([5, 6, 20, 6, 3])).toEqual([[0, 3, 4], [1, 2]]);
  expect(twoColumns([4])).toEqual([[0], []]);
  expect(twoColumns([])).toEqual([[], []]);
});

test('the section being read: the last one that reached the line; at the end of the page the last one', () => {
  const tops = [{ id: 'a', top: -300, bottom: 90 }, { id: 'b', top: 95, bottom: 400 }, { id: 'c', top: 420, bottom: 600 }];
  expect(sectionAt(tops, 60, false)).toBe('a');
  expect(sectionAt(tops, 100, false)).toBe('b');
  expect(sectionAt(tops, 100, true)).toBe('c');
  // two columns: the second begins beside the buttons, above the line, while the first is still below it
  const columns = [{ id: 'a', top: 400, bottom: 900 }, { id: 'b', top: 120, bottom: 700 }, { id: 'c', top: 720, bottom: 1200 }];
  expect(sectionAt(columns, 160, false)).toBe('a');
  expect(sectionAt(columns.map((s) => ({ ...s, top: s.top - 260, bottom: s.bottom - 260 })), 160, false)).toBe('a');
  expect(sectionAt(columns.map((s) => ({ ...s, top: s.top - 600, bottom: s.bottom - 600 })), 160, false)).toBe('c');
  expect(sectionAt(tops.map((s) => ({ ...s, top: s.top + 500, bottom: s.bottom + 500 })), 100, false)).toBe('a'); // none has yet
});

test('when it was earned: a word for the last two days, else the date, with another year', () => {
  const now = new Date(2026, 11, 23, 9).getTime();
  expect(when(new Date(2026, 11, 23, 1).getTime(), now)).toBe('today');
  expect(when(new Date(2026, 11, 22, 23).getTime(), now)).toBe('yesterday');
  expect(when(new Date(2026, 11, 14).getTime(), now)).not.toContain('2026');
  expect(when(new Date(2025, 11, 14).getTime(), now)).toContain('2025');
});
