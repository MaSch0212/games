import { beforeEach, expect, test, vi } from 'vitest';
import { kept } from './kept';

beforeEach(() => localStorage.clear());
const same = (d: unknown) => d as { moves: string };

test('a level in play comes back, for its own game only', () => {
  kept('crates').store('a', { moves: 'rrU' });
  expect(kept('crates').load('a', same)).toEqual({ moves: 'rrU' });
  expect(kept('bubbles').load('a', same)).toBeNull();
  expect(kept('crates').has('a')).toBe(true);
  kept('crates').clear('a');
  expect(kept('crates').has('a')).toBe(false);
  expect(kept('crates').load('a', same)).toBeNull();
});

test('one that no longer fits is forgotten, whether it is refused or breaks', () => {
  const k = kept('crates');
  for (const use of [() => null, () => { throw new Error('other rows'); }]) {
    k.store('a', { moves: 'r' });
    expect(k.load('a', use)).toBeNull();
    expect(k.load('a', same)).toBeNull();
  }
});

test('the oldest go first once there are more than 20; playing one makes it the newest', () => {
  const k = kept('crates');
  for (let i = 0; i < 20; i++) k.store(`l${i}`, { moves: 'r' });
  k.store('l0', { moves: 'rr' });
  k.store('l20', { moves: 'r' });
  expect([k.load('l0', same)?.moves, k.load('l1', same), k.load('l2', same)?.moves]).toEqual(['rr', null, 'r']);
});

test('broken or full storage starts fresh, without an error', () => {
  const k = kept('crates');
  for (const bad of ['{', '5', 'null', '{"a":1}', '[["a"]]']) {
    localStorage.setItem('games.crates.play', bad);
    expect(k.load('b', same)).toBeNull();
    k.store('b', { moves: 'r' });
    expect(k.load('b', same)).toEqual({ moves: 'r' });
    localStorage.clear();
  }
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
  expect(() => k.store('c', {})).not.toThrow();
  full.mockRestore();
});
