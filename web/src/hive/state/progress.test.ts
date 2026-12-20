import { expect, test } from 'vitest';
import { createProgress, layoutHash } from './progress';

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

import data from '../../../../server/internal/catalog/data/hive.json';

test('the layout hash of hexagon levels is what it was; the tiling changes it', () => {
  // the hash before tilings, kept here as the reference
  const before = (lv: { rows: string[]; marks: string[]; lines: unknown[]; patches?: string[] }) => {
    let h = 2166136261;
    for (const ch of lv.rows.join('/') + '|' + lv.marks.join('/') + '|' + JSON.stringify(lv.lines) + (lv.patches ? '|' + lv.patches.join('/') : '')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return (h >>> 0).toString(36);
  };
  for (const lv of (data as { id: string; rows: string[]; marks: string[]; lines: unknown[]; patches?: string[]; tiling?: string }[]).filter((l) => !l.tiling)) expect(layoutHash(lv)).toBe(before(lv));
  const lv = (data as { id: string; rows: string[]; marks: string[]; lines: unknown[] }[])[0];
  expect(layoutHash({ ...lv, tiling: 'oct' })).not.toBe(layoutHash(lv));
  expect(layoutHash({ ...lv, tiling: 'blocks', blocks: lv.rows.map((r) => '.'.repeat(r.length)) })).not.toBe(layoutHash({ ...lv, tiling: 'blocks' }));
});
