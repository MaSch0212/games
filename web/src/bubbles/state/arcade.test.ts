import { beforeEach, describe, expect, it, vi } from 'vitest';
import { localDay } from '../../shared/scores';
import { clock, createArcade } from './arcade';

describe('bubbles arcade save', () => {
  beforeEach(() => localStorage.clear());
  const board = { rows: ['1'], rng: 1, seg: 2, cur: 1, next: 1, shots: 1, points: 0, tier: 1 };

  it('adds Zen points per day and sends the day total', () => {
    const send = vi.fn();
    const a = createArcade(localStorage, send);
    a.addZen(30, board);
    a.addZen(50, board);
    expect(a.zenTotal()).toBe(80);
    expect(send).toHaveBeenLastCalledWith('bubbles', 'zen', 80, localDay());
    expect(createArcade(localStorage, send).zenBoard()).toEqual(board); // kept for next time
  });

  it('keeps the best Rush run and sends a day only when it improves', () => {
    const send = vi.fn();
    const a = createArcade(localStorage, send);
    expect(a.recordRush(40_000)).toBe(true);
    expect(a.recordRush(30_000)).toBe(false);
    expect(a.rushBest()).toBe(40_000);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("takes the account's results from other devices: per day the larger value", () => {
    const a = createArcade(localStorage, vi.fn());
    a.addZen(30, null as never);
    a.merge([
      { game: 'bubbles', mode: 'zen', day: localDay(), value: 20 }, // less than here: stays 30
      { game: 'bubbles', mode: 'zen', day: '2026-01-02', value: 500 },
      { game: 'bubbles', mode: 'rush', day: '2026-01-02', value: 90_000 },
      { game: 'sokoban', mode: 'zen', day: '2026-01-03', value: 7 },
    ]);
    expect(a.zenTotal()).toBe(530);
    expect(a.rushBest()).toBe(90_000);
    expect(createArcade(localStorage, vi.fn()).zenTotal()).toBe(530); // kept
  });

  it('shows times as m:ss and h:mm:ss', () => {
    expect(clock(65_400)).toBe('1:05');
    expect(clock(3_725_000)).toBe('1:02:05');
  });
});
