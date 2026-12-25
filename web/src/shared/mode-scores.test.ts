import { beforeEach, expect, it, vi } from 'vitest';
import { createModeScores } from './mode-scores';
import { localDay } from './scores';

const make = (send = vi.fn()) => createModeScores<'calm' | 'run', { points: number }>('x', 'x.modes', { calm: 'sum', run: 'best' }, localStorage, send);
beforeEach(() => localStorage.clear());

it('keeps a board per mode, and results across a restart', () => {
  const a = make();
  a.add('calm', 30, { points: 30 });
  a.keep('run', { points: 7 });
  a.record('run', 500);
  const b = make();
  expect([b.board('calm'), b.board('run'), b.total('calm'), b.best('run')]).toEqual([{ points: 30 }, { points: 7 }, 30, 500]);
  b.keep('run', null);
  expect(make().board('run')).toBeNull();
});
it('two tabs: points add up, the better run stays', () => {
  const send = vi.fn(), a = make(send), b = make(send);
  a.add('calm', 10, { points: 10 });
  b.add('calm', 5, { points: 5 });
  expect(b.total('calm')).toBe(15);
  a.record('run', 900);
  expect(b.record('run', 800)).toBe(false);
  expect(b.best('run')).toBe(900);
  expect(send).toHaveBeenLastCalledWith('x', 'run', 900, localDay());
});
it('results of the account: the larger value of a day; a mode that adds up has no best', () => {
  const a = make();
  expect(a.merge([{ game: 'x', mode: 'calm', day: '2026-01-02', value: 50 }, { game: 'x', mode: 'run', day: '2026-01-02', value: 70 }, { game: 'y', mode: 'run', day: '2026-01-02', value: 999 }, { game: 'x', mode: 'other', day: '2026-01-02', value: 9 }])).toBe(true);
  expect([a.total('calm'), a.best('calm'), a.best('run')]).toEqual([50, 0, 70]);
  expect(a.merge([{ game: 'x', mode: 'run', day: '2026-01-02', value: 60 }])).toBe(false);
});
