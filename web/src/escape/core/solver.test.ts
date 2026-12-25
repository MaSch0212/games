import { expect, test } from 'vitest';
import { compile } from './board.js';
import { rate, think } from './classify.js';
import { drawFeatures, FEATURES } from './features.js';
import { generate, idle, without } from './generator.js';
import { burnt, isWon, apply, movable, occupancy, reach, replay, start, waysOut } from './play.js';
import { makeRng } from './random.js';
import { canGoWrong, solve } from './solver.js';

/** The fewest moves by plain breadth-first search over the rules, without any of the solver's shortcuts (-1: none). */
function plainSearch(B: any, limit = 60000): number | null {
  const key = (S: any) => [...S.pos, ...S.skin, ...S.used, S.moves % 2].join();
  let layer = [start(B)];
  const seen = new Set([key(layer[0])]);
  for (let n = 1; layer.length; n++) {
    const next: any[] = [];
    for (const S of layer) {
      const occ = occupancy(B, S);
      for (let b = 0; b < B.blocks.length; b++) {
        if (!movable(B, S, b)) continue;
        for (const p of reach(B, S, b, occ)) {
          const moves = waysOut(B, S, b, p, occ).map((l: any) => [b, p, l.dir]);
          if (p !== S.pos[b]) moves.push([b, p] as any);
          for (const m of moves) {
            const T = apply(B, S, m as any);
            if (isWon(B, T)) return n;
            if (burnt(B, T) >= 0 || seen.has(key(T))) continue;
            seen.add(key(T));
            next.push(T);
          }
        }
      }
      if (seen.size > limit) return null;
    }
    layer = next;
  }
  return -1;
}

const small = { sides: [[3, 4], [4, 3], [4, 4]], colors: [2, 3], fill: [0.4, 0.6], big: 3 };

test('par is the fewest moves there are, with every extra', () => {
  let checked = 0;
  for (const f of [null, ...FEATURES]) for (let seed = 1; seed <= 3; seed++) {
    const g = generate({ tier: 1, features: f ? [f] : [], seed, timeMs: 400, plan: small, aim: 3 });
    if (!g) continue;
    const plain = plainSearch(compile(g.level));
    if (plain === null) continue;
    expect([f, seed, g.par]).toEqual([f, seed, plain]);
    checked++;
  }
  expect(checked).toBeGreaterThan(20);
}, 60000);

test('a solution can be played, and ends with the board clear', () => {
  for (const [i, tier] of [1, 2, 3].entries()) {
    const g = generate({ tier, features: drawFeatures(makeRng(i + 5), tier), seed: 40 + i, timeMs: 3000 })!;
    const B = compile(g.level), states = replay(B, g.solution)!;
    expect(states).not.toBeNull();
    expect(isWon(B, states.at(-1)!)).toBe(true);
    expect(states.length - 1).toBe(g.par);
    expect(rate(B, solve(B)).tier).toBe(g.rating.tier);
    // from the middle of it, the rest of it is still the shortest way
    const half = states[Math.floor(states.length / 2)];
    expect(solve(B, half).par).toBe(g.par - half.moves);
  }
}, 30000);

test('a position that cannot be won is said to be stuck', () => {
  const B = compile({ rows: ['######', '#t..1#'.replace('1#', '.1'), '######'], blocks: ['......', '..AB..', '......'], kinds: ['A2', 'B0'], exits: [] });
  // the stone stands between the red block and its exit, for good
  expect(solve(B).status).toBe('stuck');
});

test('a level without one of its extras is still a level', () => {
  for (const f of ['stone', 'arrow', 'ice', 'fuse', 'lock', 'shutter', 'count', 'mat', 'crate', 'frost', 'latch']) { // (paint: without it many a level cannot be cleared)
    const g = generate({ tier: 2, features: [f], seed: 3, timeMs: 1500 })!;
    const B = compile(without(g.level, f)!);
    expect([f, B.errors]).toEqual([f, undefined]);
    expect(rate(B, solve(B)).features).toEqual([]);
  }
}, 30000);

test('a place is free when exits lead to it, however it was found first', () => {
  // the campaign's level 71 as it was: 14 moves were said to be the fewest, and 13 do
  const l = { rows: ['###444###', '#.......#', '#.......#', '#.......5', '#.......5', '#.......#', '#.......#', '###77666#'], blocks: ['.........', '.A..B..C.', '.ADD.EFC.', '.GGDHHFI.', '.GG.HJKI.', '.LLMMMKI.', '.LLMMNNN.', '.........'], kinds: ['A7i3', 'B7', 'C4', 'D0c4', 'E5', 'F4', 'G0c4', 'H4', 'I4', 'J4i4', 'K5', 'L0c5', 'M4i4', 'N6'], exits: [] };
  const B = compile(l), r = solve(B);
  expect(r.par).toBe(13);
  expect(isWon(B, replay(B, r.moves!)!.at(-1)!)).toBe(true);
});

test('two moves that only help together are more to look at than one, and one more than none', () => {
  // red, two cells high, leaves to the right; the stones before it have to go up and down
  const level = (stones: string) => compile({ rows: ['#####', '###.#', '#...1', '#...1', '###.#', '#####'], blocks: ['.....', '.....', stones.includes('B') ? '.A.B.' : '.A...', stones.includes('C') ? '.A.C.' : '.A...', '.....', '.....'], kinds: ['A1', ...[...stones].map((x) => `${x}0`)], exits: [] });
  const [none, one, two] = ['', 'B', 'BC'].map((x) => { const B = level(x), r = solve(B); return { extra: r.extra, looked: think(B).looked, score: rate(B, r as never).score }; });
  expect([none!.extra, one!.extra, two!.extra]).toEqual([0, 1, 2]);
  expect(none!.looked).toBe(1);
  expect(one!.looked).toBeGreaterThan(none!.looked);
  expect(two!.looked).toBeGreaterThan(one!.looked);
  expect(two!.score).toBeGreaterThan(one!.score);
});

test('paint that nobody has to use does nothing', () => {
  // red leaves to the left; blue has no exit until the paint makes it red
  const l = { rows: ['######', '1.t..#', '######'], blocks: ['......', '.A..B.', '......'], kinds: ['A1', 'B2'], exits: [] }, par = (x: typeof l) => solve(compile(x)).par!;
  expect(idle(l, { par: par(l) } as never, ['paint'], 10000)).toEqual([]);
  const spare = { ...l, kinds: ['A1', 'B1'] };
  expect(idle(spare, { par: par(spare) } as never, ['paint'], 10000)).toEqual(['paint']);
});

test('taking the locks off the blocks leaves the keys a locked exit needs, and the other way round', () => {
  const l = { rows: ['######', '1....A', '1....#', '######'], blocks: ['......', '.C..D.', '.E....', '......'], kinds: ['C1k', 'D2', 'E1l'], exits: ['A2l'] };
  expect(without(l, 'lock')).toMatchObject({ kinds: ['C1k', 'D2', 'E1'], exits: ['A2l'] });
  expect(without(l, 'latch')).toMatchObject({ kinds: l.kinds, exits: [], rows: ['######', '1....2', '1....#', '######'] });
  expect(without({ ...l, kinds: ['C1k', 'D2', 'E1'] }, 'latch')!.kinds).toEqual(['C1', 'D2', 'E1']);
});

test('stones and crates are taken away each by themselves, whatever their letters', () => {
  const l = { rows: ['#######', '1.....#', '#######'], blocks: ['.......', '.a.c.k.', '.......'], kinds: ['a1', 'c0', 'k0c1'], exits: [] };
  expect(without(l, 'stone')!.kinds).toEqual(['a1', 'k0c1']);
  expect(without(l, 'crate')!.kinds).toEqual(['a1', 'c0']);
});

test('a stone and a block of its shape are not taken for each other where paint lies', () => {
  const of = (rows: string[], blocks: string[], kinds: string[]) => { const B = compile({ rows, blocks, kinds, exits: [] }), r = solve(B); return [r.status, r.par, plainSearch(B)]; };
  expect(of(['####', '#..#', '#.t#', '#11#'], ['....', '.BB.', '.AC.', '....'], ['A0', 'B1', 'C1'])).toEqual(['stuck', undefined, -1]);
  expect(of(['#####', '#...2', '#3.v2', '##2##'], ['.....', '.CAB.', '.....', '.....'], ['A0', 'B0', 'C1'])).toEqual(['solved', 9, 9]);
  expect(of(['#3###', '#...#', '#.#v#', '###3#'], ['.....', '..BA.', '.C...', '.....'], ['A2', 'B0', 'C0i1'])).toEqual(['solved', 2, 2]);
});

test('a level that shutters can lose is watched', () => {
  const B = compile({ rows: ['####', 'A.1#', 'A..#', '####'], blocks: ['....', '.A..', '.BB.', '....'], kinds: ['A1', 'B1'], exits: ['A1o'] });
  expect(canGoWrong(B)).toBeTruthy();
  expect(solve(B).par).toBe(2);
  expect(solve(B, apply(B, start(B), [0, 5, 3])).status).toBe('stuck');
});
