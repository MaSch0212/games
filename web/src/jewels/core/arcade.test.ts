import { describe, expect, it } from 'vitest';
import { FULL, multiplier, newRun, packRun, playRun, QUICK_MS, runOver, RUSH_MS, rushTick, TIME_JEWEL_MS, unpackRun } from './arcade.js';
import { hasTime } from './cells.js';
import { hasMove, movesOf } from './engine.js';
import { makeRng } from './random.js';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
function wander(run: Any, most: number, seed = 5) {
  const rng = makeRng(seed);
  for (let n = 0; n < most && !runOver(run); n++) { const all = movesOf(run.L, run.state); run = (playRun(run, all[Math.floor(rng() * all.length)]!) as Any).run; }
  return run;
}

describe('the modes', () => {
  it('Zen always has a move', () => {
    const run = wander(newRun('zen', 4), 500);
    expect(run.state.moves).toBe(500);
    expect(hasMove(run.L, run.state)).toBe(true);
  });
  it('Classic ends when no move is left, not before', () => {
    const run = wander(newRun('classic', 2), 3000);
    expect(runOver(run)).toBe(true);
    expect(movesOf(run.L, run.state)).toHaveLength(0);
  });
  it('Whirl ends when a fuse runs out', () => {
    const run = wander(newRun('whirl', 3), 3000);
    expect(run.state.fused).toBe(true);
    expect(playRun(run, { kind: 'turn', at: 0 })).toBeNull();
  });
  it('Rush ends with its time', () => {
    const run = newRun('rush', 1);
    expect(runOver(rushTick(run, RUSH_MS - 1))).toBe(false);
    expect(runOver(rushTick(run, RUSH_MS + 5))).toBe(true);
  });
  it('a time jewel adds time', () => {
    let run: Any = newRun('rush', 1), seen = 0;
    const rng = makeRng(9);
    for (let n = 0; n < 200; n++) {
      run = { ...run, left: 1000 };
      const all = movesOf(run.L, run.state), r: Any = playRun(run, all[Math.floor(rng() * all.length)]!);
      const cleared = r.result.steps.reduce((k: number, s: Any) => k + s.time, 0);
      expect(r.run.left).toBe(1000 + cleared * TIME_JEWEL_MS);
      seen += cleared;
      run = r.run;
    }
    expect(seen).toBeGreaterThan(0);
    expect(Array.from(run.state.cells as Int16Array).filter(hasTime).length <= 64).toBe(true);
  });
  it('quick lines raise the multiplier, slow ones lower it', () => {
    let run: Any = newRun('rush', 6);
    const next = (wait: number) => { run = rushTick(run, wait); run = (playRun(run, movesOf(run.L, run.state)[0]!) as Any).run; };
    next(0);
    for (let n = 0; n < FULL; n++) next(500);
    expect(multiplier(run)).toBe(2);
    next(QUICK_MS + 1);
    expect(multiplier(run)).toBe(1);
  });
  it('a kept run goes on the same', () => {
    for (const mode of ['classic', 'zen', 'whirl']) {
      const run = wander(newRun(mode, 8), 12), back = unpackRun(JSON.parse(JSON.stringify(packRun(run))));
      expect(wander(back, 5).state.cells).toEqual(wander(run, 5).state.cells);
    }
    expect(unpackRun({ mode: 'zen', cells: 'no' })).toBeNull();
  });
});
