import { describe, expect, it } from 'vitest';
import { AURORA, BEACON, cellText, EMBER, kindOf, PRISM } from './cells.js';
import { finalScore, goalsLeft, initialState, isLost, isWon, linesAt, loadLevel, MAX_STEPS, movesOf, play } from './engine.js';
import { makeRng } from './random.js';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
/** Rows of plain jewels, one character each, unless a row has two characters to a cell already. */
const level = (rows: string[], more: Any = {}): Any => loadLevel({ rows: rows.map((r) => (more.wide ? r : [...r].map((c) => c + (c === '#' ? '#' : c === '_' ? '_' : '.')).join(''))), refill: false, ...more });
const text = (L: Any, st: Any) => Array.from({ length: L.rows }, (_, y) => Array.from({ length: L.cols }, (_, x) => cellText(st.cells[y * L.cols + x])).join(''));
const swap = (a: number, b: number) => ({ kind: 'swap', a, b });
const go = (L: Any, move: Any, st: Any = initialState(L)) => play(L, st, move) as Any;
const kinds = (r: Any) => r.steps[0].made.map((m: Any) => kindOf(m.cell));

describe('swapping', () => {
  it('is not allowed without a line, and changes nothing', () => {
    const L = level(['abc', 'cab', 'bca']), st = initialState(L);
    expect(play(L, st, swap(0, 1))).toBeNull();
    expect(st.moves).toBe(0);
    expect(text(L, st)).toEqual(['a.b.c.', 'c.a.b.', 'b.c.a.']);
  });
  it('is only for neighbours, not across the edge', () => {
    const L = level(['aab', 'acc']);
    expect(play(L, initialState(L), swap(2, 3))).toBeNull();
    expect(play(L, initialState(L), swap(0, 2))).toBeNull();
  });
  it('clears three and lets the rest fall', () => {
    const L = level(['dcb', 'aab', 'bca']), r = go(L, swap(5, 8));
    expect(r.steps[0].cleared.sort()).toEqual([6, 7, 8].map((i) => i - 3).sort());
    expect(text(L, r.state)).toEqual(['______', 'd.c.b.', 'b.c.b.']);
    expect(r.state.score).toBe(30);
  });
});

describe('special jewels', () => {
  it('come from four, five, a corner and six', () => {
    expect(kinds(go(level(['aaba', 'cdac']), swap(2, 6)))).toEqual([EMBER]);
    expect(kinds(go(level(['aabaa', 'cdacd']), swap(2, 7)))).toEqual([PRISM]);
    expect(kinds(go(level(['aabaaa', 'cdacdc']), swap(2, 8)))).toEqual([AURORA]);
    expect(kinds(go(level(['aabc', 'cdad', 'dcac', 'bdbd'].map((r, y) => (y === 0 ? 'aaba' : r))), swap(2, 3)))).toEqual([BEACON]);
  });
  it('an Ember clears the cells around it, and sets off another', () => {
    const L = level(['c.d.c.d.c.', 'd.c.d.c.d.', 'aea.b.ced.', 'c.d.a.d.c.', 'd.c.d.c.d.'], { wide: true });
    const r = go(L, swap(12, 17));
    expect(r.steps[0].fired.map((f: Any) => f.at)).toEqual([10]);
    expect(r.steps[0].cleared).toEqual(expect.arrayContaining([5, 6, 10, 11, 12, 15, 16]));
    const chain = level(['c.d.c.d.', 'aea.b.c.', 'cedea.d.'], { wide: true });
    expect(go(chain, swap(6, 10)).steps[0].fired.map((f: Any) => f.at).sort()).toEqual([4, 8, 9]);
  });
  it('a Beacon clears its row and column', () => {
    const L = level(['c.d.c.d.', 'aba.b.c.', 'c.d.a.d.', 'd.c.d.c.'], { wide: true });
    expect(go(L, swap(6, 10)).steps[0].cleared.sort((a: number, b: number) => a - b)).toEqual([0, 4, 5, 6, 7, 8, 12]);
  });
  it('a Prism clears the colour it is swapped with', () => {
    const L = level(['P.a.c.', 'c.d.a.', 'a.c.d.'], { wide: true });
    expect(go(L, swap(0, 1)).steps[0].cleared.sort((a: number, b: number) => a - b)).toEqual([0, 1, 5, 6]);
  });
  it('a Prism goes off with the block it is turned in, and takes the colour there is most of', () => {
    const L = level(['P.a.c.', 'c.d.a.', 'a.c.d.', 'd.a.d.'], { wide: true, turn: true }), r = go(L, { kind: 'turn', at: 0 });
    expect(r.steps[0].fired).toEqual([{ at: 1, kind: PRISM }]);
    expect(r.steps[0].cleared.sort((a: number, b: number) => a - b)).toEqual([1, 4, 5, 6, 10]);
    expect(go(L, { kind: 'turn', at: 7 }).steps.flatMap((s: Any) => s.fired)).toEqual([]);
  });
  it('two Prisms turned together clear the board', () => {
    const L = level(['P.a.c.', 'P.d.a.', 'a.c.d.', 'd.a.d.'], { wide: true, turn: true });
    expect(go(L, { kind: 'turn', at: 0 }).steps[0].cleared).toHaveLength(12);
  });
  it('a time jewel gives its time also when a Prism turns it into a special one', () => {
    const L = level(['P.aec.', 'c.d.at', 'atc.d.'], { wide: true });
    expect(go(L, swap(0, 1)).steps[0].time).toBe(2);
  });
  it('two Prisms clear the board', () => {
    const L = level(['P.P.c.', 'c.d.a.'], { wide: true });
    expect(go(L, swap(0, 1)).steps[0].cleared).toHaveLength(6);
  });
});

describe('obstacles', () => {
  it('a chained jewel cannot be moved; a line opens the chain, the next one clears it', () => {
    const L = level(['c.d.a.', 'axa.c.', 'd.c.d.'], { wide: true });
    expect(play(L, initialState(L), swap(3, 0))).toBeNull();
    const r = go(L, swap(2, 5));
    expect(r.steps[0].hit).toEqual([3]);
    expect(cellText(r.state.cells[3])).toBe('a.');
  });
  it('a stone takes a hit beside a line', () => {
    const L = level(['c.d.a.', 'a.a.c.', 'S2S1d.'], { wide: true }), r = go(L, swap(2, 5));
    expect(cellText(r.state.cells[6])).toBe('S1');
    expect(r.steps[0].cleared).toContain(7);
  });
  it('frost thaws under a cleared jewel', () => {
    const L = level(['cda', 'aac'], { frost: ['000', '210'], goals: { frost: true }, moves: 5 }), r = go(L, swap(2, 5));
    expect(goalsLeft(L, r.state).frost).toBe(1);
    expect(r.steps[0].thawed.sort()).toEqual([3, 4]);
  });
  it('a key leaves at the bottom and wins', () => {
    const L = level(['K.d.a.', 'a.a.c.'], { wide: true, goals: { keys: true }, moves: 5 }), r = go(L, swap(2, 5));
    expect(r.state.keys).toBe(1);
    expect(isWon(L, r.state)).toBe(true);
  });
  it('a fuse that runs out loses', () => {
    const L = level(['c.dAa.', 'a.a.c.', 'cBd.c.'], { wide: true, goals: { points: 9999 }, moves: 5 }), r = go(L, swap(2, 5));
    expect(r.state.fused).toBe(true);
    expect(isLost(L, r.state)).toBe(true);
  });
});

describe('turning', () => {
  it('goes clockwise and always costs a move', () => {
    const L = level(['ab', 'dc'], { turn: true }), r = go(L, { kind: 'turn', at: 0 });
    expect(text(L, r.state)).toEqual(['d.a.', 'c.b.']);
    expect(r.state.moves).toBe(1);
  });
  it('does not work with a chain in the block or beyond the edge', () => {
    const L = level(['axb.', 'd.c.'], { wide: true, turn: true });
    expect(play(L, initialState(L), { kind: 'turn', at: 0 })).toBeNull();
    expect(play(L, initialState(L), { kind: 'turn', at: 1 })).toBeNull();
  });
});

describe('a whole game', () => {
  it('never gets stuck, not even on the smallest board', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const L = loadLevel({ rows: Array(3).fill('*.*.*.'), colors: 7, seed, goals: { points: 1e6 }, moves: 99 } as Any), rng = makeRng(seed);
      let st = initialState(L);
      if (!movesOf(L, st).length) continue;
      for (let n = 0; n < 40; n++) { const all = movesOf(L, st); st = (play(L, st, all[Math.floor(rng() * all.length)]!) as Any).state; }
      expect(isLost(L, st)).toBe(false);
    }
  });
  const rows = Array.from({ length: 8 }, () => '*.'.repeat(8));
  it('starts without a line and with a move, and plays the same from the same moves', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const L: Any = loadLevel({ rows, seed, colors: 6 }), run = () => {
        const rng = makeRng(seed);
        let st: Any = initialState(L);
        expect(st.cells.every((v: number) => v > 0)).toBe(true);
        expect(movesOf(L, st).length).toBeGreaterThan(0);
        expect(linesAt(L, st.cells)).toEqual([]);
        for (let i = 0; i < 40; i++) {
          const all = movesOf(L, st), r: Any = play(L, st, all[Math.floor(rng() * all.length)]!);
          expect(linesAt(L, r.state.cells)).toEqual([]);
          expect(r.steps.length).toBeLessThanOrEqual(MAX_STEPS);
          st = r.state;
        }
        return st;
      };
      expect(run()).toEqual(run());
    }
  });
  it('ends a cascade that would go on for ever', () => {
    const L: Any = loadLevel({ rows, seed: 3, colors: 2 }), st = initialState(L), all = movesOf(L, st);
    if (all.length) expect((play(L, st, all[0]!) as Any).steps.length).toBeLessThanOrEqual(MAX_STEPS);
  });
  it('is lost when no shuffle gives a move', () => {
    const L = level(['c.d.a.', 'a.a.c.', 'S3S3S3'], { wide: true, goals: { points: 9999 }, moves: 9 }), r = go(L, swap(2, 5));
    expect(isLost(L, r.state)).toBe(true);
  });
  it('counts the moves left at a win', () => {
    const L = level(['cda', 'aac'], { goals: { points: 30 }, moves: 5 }), r = go(L, swap(2, 5));
    expect(finalScore(L, r.state)).toBe(30 + 4 * 100);
  });
  it('a puzzle makes no special jewels', () => {
    const L = level(['aaba', 'bbab'], { goals: { clear: true }, moves: 1 }), r = go(L, swap(2, 6));
    expect(isWon(L, r.state)).toBe(true);
  });
});
