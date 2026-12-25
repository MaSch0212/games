import { expect, test } from 'vitest';
import { initialState, isLost, isWon, loadLevel, movesOf, play } from './engine.js';
import { makeRng } from './random.js';
import { tip } from './solver.js';

test.each([true, false])('with lanterns the tip lines something up itself, and does not lose where another move would not (turning: %s)', (turn) => {
  const rows = ['*.*.*.*.*.*.', ...Array.from({ length: 4 }, () => '*.'.repeat(6)), '*l*.*.*l*.*.'];
  for (let seed = 1; seed <= 8; seed++) {
    const L = loadLevel({ rows, seed, colors: 6, turn, goals: { lanterns: 30 }, moves: 40 } as never), rng = makeRng(seed);
    let st = initialState(L);
    while (!isWon(L, st) && !isLost(L, st)) {
      const lining = movesOf(L, st).map((m) => play(L, st, m)!).filter((r) => r.steps[0]!.cleared.length || r.steps[0]!.hit.length);
      const move = tip(L, st), shown = move && play(L, st, move)!;
      expect(!!shown).toBe(lining.length > 0);
      if (shown) expect([shown.steps[0]!.cleared.length + shown.steps[0]!.hit.length > 0, shown.state.escaped]).toEqual([true, lining.every((r) => r.state.escaped)]);
      const all = movesOf(L, st);
      st = play(L, st, all[Math.floor(rng() * all.length)]!)!.state;
    }
  }
});
