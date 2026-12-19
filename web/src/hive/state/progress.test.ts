import { expect, test } from 'vitest';
import { createProgress } from './progress';

const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage; };
const lv = { id: 'a', rows: ['hEe'], marks: ['.nn'], lines: [] };

test('a level in play is kept and comes back as it was', () => {
  const p = createProgress(store());
  p.store(lv, { open: Uint8Array.from([1, 1, 0]), mistakes: 2 }, 61234);
  expect(p.inProgress('a')).toBe(true);
  const back = p.load(lv)!;
  expect(Array.from(back.open)).toEqual([1, 1, 0]);
  expect(back.mistakes).toBe(2);
  expect(back.ms).toBe(61234);
  p.clear('a');
  expect(p.load(lv)).toBeNull();
});

test('a level that changed drops what was kept for it', () => {
  const p = createProgress(store());
  p.store(lv, { open: Uint8Array.from([1, 1, 0]), mistakes: 0 }, 0);
  expect(p.load({ ...lv, rows: ['eEh'] })).toBeNull();
  expect(p.inProgress('a')).toBe(false);
});
