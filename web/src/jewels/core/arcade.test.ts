import { describe, expect, it } from 'vitest';
import { CAUGHT, CLASSIC_SAFE, DEEP, DIG_MOVES, digLeft, FULL, highestLantern, MOST, multiplier, newRun, packRun, playRun, QUICK_MS, runLevel, runOver, ROW_MOVES, RUSH_MS, rushTick, TIME_JEWEL_MS, unpackRun } from './arcade.js';
import { hasTime, isStone, parseCell } from './cells.js';
import { hasMove, movesOf, play } from './engine.js';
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
  it('Lanterns ends when one gets away', () => {
    const run = wander(newRun('lanterns', 3), 3000);
    expect(run.state.escaped).toBe(true);
    expect(playRun(run, movesOf(run.L, run.state)[0]!)).toBeNull();
  });
  it('lanterns caught raise the multiplier, also in a run that was kept', () => {
    const run: Any = newRun('lanterns', 3), at = (lanterns: number) => ({ ...run, state: { ...run.state, lanterns } });
    expect([0, CAUGHT - 1, CAUGHT, CAUGHT * 100].map((n) => multiplier(at(n)))).toEqual([1, 1, 2, MOST]);
    expect(multiplier(unpackRun(packRun(at(CAUGHT * 2))) as Any)).toBe(3);
  });
  it('Dig begins on three rows of ground, gives moves for each row deeper and ends without', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const run: Any = newRun('dig', seed), stones = Array.from(run.state.cells as Int16Array, isStone);
      expect([stones.indexOf(true) >= 40, stones.filter(Boolean).length > 9, digLeft(run)]).toEqual([true, true, DIG_MOVES]);
    }
    const run = wander(newRun('dig', 3), 3000);
    expect(run.state.moves).toBe(DIG_MOVES + run.state.depth * ROW_MOVES);
    expect(playRun(run, movesOf(run.L, run.state)[0]!)).toBeNull();
  });
  it('the depth raises the multiplier', () => {
    const run: Any = newRun('dig', 3), at = (depth: number) => ({ ...run, state: { ...run.state, depth } });
    expect([0, DEEP - 1, DEEP, DEEP * 100].map((n) => multiplier(at(n)))).toEqual([1, 1, 2, MOST]);
  });
  it('tells how many moves the highest lantern has', () => {
    const run: Any = newRun('lanterns', 3), cells = run.state.cells.slice();
    expect(highestLantern(run)).toBe(0);
    cells[60] = parseCell('al'); cells[19] = parseCell('bl');
    expect(highestLantern({ ...run, state: { ...run.state, cells } })).toBe(3);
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
    for (const mode of ['classic', 'zen', 'whirl', 'lanterns', 'dig']) {
      const run = wander(newRun(mode, 8), 12), back = unpackRun(JSON.parse(JSON.stringify(packRun(run))));
      expect(wander(back, 5).state).toMatchObject((({ cells, lanterns, depth }) => ({ cells, lanterns, depth }))(wander(run, 5).state));
    }
    expect(unpackRun({ mode: 'zen', cells: 'no' })).toBeNull();
  });
  it('a damaged one does not', () => {
    const good = packRun(newRun('whirl', 3)), rest = good.cells.slice(2);
    expect(unpackRun(good)).not.toBeNull();
    for (const bad of [{ moves: 'x' }, { moves: -1 }, { points: undefined }, { points: '12' }, { rng: null }, { cells: 'K.' + rest }, { cells: 'S1' + rest }, { cells: 'ax' + rest }, { cells: '__' + rest }]) expect(unpackRun({ ...good, ...bad }), JSON.stringify(bad)).toBeNull();
    expect(unpackRun({ ...good, mode: 'classic', cells: 'aF' + rest })).toBeNull();
    expect(unpackRun({ ...good, cells: 'al' + rest })).toBeNull();
    expect(unpackRun({ ...packRun(newRun('lanterns', 3)), lanterns: undefined })).toBeNull();
    expect(unpackRun({ ...good, cells: 'S1' + rest })).toBeNull();
    expect(unpackRun({ ...packRun(newRun('dig', 3)), depth: -1 })).toBeNull();
  });
  it('Classic does not end in its first moves', () => {
    for (let seed = 1; seed <= 40; seed++) expect(wander(newRun('classic', seed), CLASSIC_SAFE, seed).state.moves).toBe(CLASSIC_SAFE);
  });
  it('time jewels get rarer in Rush', () => {
    const times = (moves: number) => { const run: Any = { ...newRun('rush', 4), L: runLevel('rush', moves) }; let st = run.state, n = 0; const rng = makeRng(2); for (let k = 0; k < 400; k++) { const all = movesOf(run.L, st), r: Any = play(run.L, st, all[Math.floor(rng() * all.length)]!); n += r.steps.reduce((a: number, s: Any) => a + s.time, 0); st = r.state; } return n; };
    expect(times(200)).toBeLessThan(times(0) / 2);
  });
});
