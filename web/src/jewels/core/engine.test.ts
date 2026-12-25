import { describe, expect, it } from 'vitest';
import { AURORA, THUNDER, cellText, EMBER, isLantern, kindOf, parseCell, PRISM } from './cells.js';
import { finalScore, goalsLeft, initialState, isLost, isOver, isWon, JEWEL_POINTS, LANTERN_POINTS, linesAt, loadLevel, MAX_STEPS, movesOf, play, TREASURE_POINTS } from './engine.js';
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
    expect(kinds(go(level(['aabc', 'cdad', 'dcac', 'bdbd'].map((r, y) => (y === 0 ? 'aaba' : r))), swap(2, 3)))).toEqual([THUNDER]);
  });
  it('an Ember clears the cells around it, and sets off another', () => {
    const L = level(['c.d.c.d.c.', 'd.c.d.c.d.', 'aea.b.ced.', 'c.d.a.d.c.', 'd.c.d.c.d.'], { wide: true });
    const r = go(L, swap(12, 17));
    expect(r.steps[0].fired.map((f: Any) => f.at)).toEqual([10]);
    expect(r.steps[0].cleared).toEqual(expect.arrayContaining([5, 6, 10, 11, 12, 15, 16]));
    const chain = level(['c.d.c.d.', 'aea.b.c.', 'cedea.d.'], { wide: true });
    expect(go(chain, swap(6, 10)).steps[0].fired.map((f: Any) => f.at).sort()).toEqual([4, 8, 9]);
  });
  it('a Thunder clears its row and column', () => {
    const L = level(['c.d.c.d.', 'aba.b.c.', 'c.d.a.d.', 'd.c.d.c.'], { wide: true });
    expect(go(L, swap(6, 10)).steps[0].cleared.sort((a: number, b: number) => a - b)).toEqual([0, 4, 5, 6, 7, 8, 12]);
  });
  it('a Prism clears the colour it is swapped with', () => {
    const L = level(['P.a.c.', 'c.d.a.', 'a.c.d.'], { wide: true });
    expect(go(L, swap(0, 1)).steps[0].cleared.sort((a: number, b: number) => a - b)).toEqual([0, 1, 5, 6]);
  });
  it('a Prism goes off with the block it is turned in, and takes the colour there is most of', () => {
    const L = level(['P.a.c.', 'c.d.a.', 'a.c.d.', 'd.a.d.'], { wide: true, turn: true }), r = go(L, { kind: 'turn', at: 0 });
    expect(r.steps[0].fired).toEqual([{ at: 1, kind: PRISM, took: expect.arrayContaining([4, 5, 6, 10]) }]);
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
  it('tells which special jewel took which cell', () => {
    const chain = level(['c.d.c.d.', 'aea.b.c.', 'cedea.d.'], { wide: true }), { fired, cleared } = go(chain, swap(6, 10)).steps[0];
    const all = fired.flatMap((f: Any) => f.took);
    expect(new Set(all).size).toBe(all.length);
    expect(all.every((i: number) => cleared.includes(i))).toBe(true);
    for (const f of fired) for (const i of f.took) expect(Math.max(Math.abs((i % 4) - (f.at % 4)), Math.abs((i >> 2) - (f.at >> 2)))).toBe(1);
  });
  it('two special jewels go off from where the second one stands, a Prism from its own cell', () => {
    const two = go(level(['c.d.c.d.', 'd.aebec.', 'c.d.c.d.'], { wide: true }), swap(5, 6)).steps[0].fired;
    expect(two.map((f: Any) => [f.at, f.kind, f.with])).toEqual([[6, EMBER, EMBER], [5, EMBER, undefined]]);
    expect([two[0].took.length, two[1].took.length]).toEqual([11, 0]);
    const prism = go(level(['c.aeP.d.', 'd.c.d.a.'], { wide: true }), swap(1, 2)).steps[0].fired;
    expect(prism[0]).toMatchObject({ at: 1, kind: PRISM, with: EMBER });
    expect(prism.map((f: Any) => f.at)).toContain(7); // the other a became an Ember, and goes off itself
  });
  // a line of c with an Ember in it goes off beside the Prism (3); there are more d than c
  it('a Prism takes the colour of the special jewel that sets it off', () => {
    const { fired, cleared } = go(level(['d.c.d.P.d.', 'c.a.ced.d.', 'd.a.d.d.c.', 'a.d.a.a.d.'], { wide: true }), swap(1, 6)).steps[0];
    expect(fired.map((f: Any) => [f.at, f.kind])).toEqual([[7, EMBER], [3, PRISM]]);
    expect(cleared).toContain(14); // the c far away
    expect(cleared).not.toContain(4); // a d out of the Ember's reach
  });
  it('a Prism whose colour is already gone takes the commonest of the others', () => {
    // swapped with a c, the first Prism clears all c; the Ember among them sets off the second
    const { fired, cleared } = go(level(['P.c.a.d.d.', 'a.d.d.a.d.', 'd.a.a.ceP.'], { wide: true }), swap(0, 1)).steps[0];
    expect(fired.map((f: Any) => f.kind)).toEqual([PRISM, EMBER, PRISM]);
    expect(cleared).toContain(10);
    expect(cleared).not.toContain(2);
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

describe('treasure', () => {
  it('comes out with the last hit of its stone, for points of its own', () => {
    const L = level(['c.d.b.', 'a.a.T1', 'c.d.a.'], { wide: true, refill: false, goals: { treasure: true }, moves: 9 });
    const deep = level(['c.d.b.a.', 'a.a.c.T2', 'c.d.a.b.'], { wide: true, refill: false, goals: { treasure: true }, moves: 9 }), r = go(deep, swap(6, 10));
    expect(r.steps[0]).toMatchObject({ hit: [7], found: [] });
    expect(cellText(r.state.cells[7])).toBe('T1');
    const last = level(['c.d.b.a.', 'a.a.c.T1', 'c.d.a.b.'], { wide: true, refill: false, goals: { treasure: true }, moves: 9 }), q = go(last, swap(6, 10));
    expect(q.steps[0].found).toEqual([7]);
    expect(q.state.score).toBe(4 * JEWEL_POINTS + TREASURE_POINTS);
    expect(isWon(last, q.state)).toBe(true);
  });
});

describe('digging', () => {
  const deep = (rows: string[], ground: Any = { jewel: 0, treasure: 0, hard: 0 }) => level(rows, { wide: true, spawn: { ground } });
  it('goes a row deeper once the ground is low enough: all moves up, new ground comes below', () => {
    const r = go(deep(['c.d.a.e.', 'a.a.c.b.', 'c.d.S1a.', 'S1S1S1S2', 'S1S1S1S1']), swap(2, 6));
    expect(r.state.depth).toBe(1);
    const step: Any = r.steps.find((s: Any) => s.dug.length);
    expect(step.dug).toEqual([16, 17, 18, 19].map((at) => ({ at, cell: parseCell('S1') })));
    expect(Array.from(r.state.cells.slice(8, 20) as Int16Array, cellText).join('')).toBe('S1S1S1S2S1S1S1S1S1S1S1S1');
  });
  it('stays while the ground is three rows high', () => {
    const r = go(deep(['c.d.a.e.', 'a.a.c.b.', 'c.d.e.S1', 'S1S1S1S2', 'S1S1S1S1']), swap(2, 6));
    expect(r.state.depth).toBe(0);
    expect(r.steps.every((s: Any) => !s.dug.length)).toBe(true);
  });
  it('brings what the depth has: jewels, treasures, harder stones', () => {
    const texts = (ground: Any) => { const r = go(deep(['c.d.a.e.', 'a.a.c.b.', 'c.d.S1a.', 'S1S1S1S2', 'S1S1S1S1'], ground), swap(2, 6)); return r.steps.find((s: Any) => s.dug.length).dug.map((d: Any) => cellText(d.cell)); };
    expect(texts({ jewel: 0, treasure: 1, hard: 1 })).toEqual(['T3', 'T3', 'T3', 'T3']);
    for (const c of texts({ jewel: 1, treasure: 0, hard: 0 })) expect(c).toMatch(/^[a-g]\.$/);
  });
});

describe('lanterns', () => {
  const up = (rows: string[], more: Any = {}) => level(rows, { wide: true, goals: { lanterns: 9 }, moves: 9, ...more });
  it('rise a cell after each move, changing places with what lies above', () => {
    const L = up(['c.d.a.b.', 'd.c.b.c.', 'a.a.c.dl', 'b.d.a.c.']), r = go(L, swap(10, 14));
    expect(cellText(r.state.cells[7])).toBe('dl');
    expect(cellText(r.state.cells[11])).toBe('c.');
    expect(r.steps.flatMap((s: Any) => s.rose)).toEqual([[11, 7], [7, 11]]);
  });
  it('rise together where one lies on the other, and over a gap', () => {
    const L = up(['c.d.a.b.', 'd.c.b.##', 'a.a.c.dl', 'b.d.a.cl']), r = go(L, swap(10, 14));
    expect([3, 11, 15].map((i) => cellText(r.state.cells[i]))).toEqual(['dl', 'cl', 'b.']);
  });
  it('are caught in a line like any other jewel, for points of their own', () => {
    const L = up(['c.d.b.b.', 'd.c.b.c.', 'alalc.d.', 'b.d.a.c.']), r = go(L, swap(10, 14));
    expect(r.steps[0].caught.sort()).toEqual([8, 9]);
    expect(r.state.lanterns).toBe(2);
    expect(r.state.score).toBe(3 * JEWEL_POINTS + 2 * LANTERN_POINTS);
    expect(goalsLeft(L, r.state).lanterns).toBe(7);
  });
  it('drift away from the top, and the level is lost', () => {
    const L = up(['c.d.a.dl', 'd.c.b.c.', 'a.a.c.d.', 'b.d.a.c.']), r = go(L, swap(10, 14));
    expect(r.steps.at(-1).away).toEqual([3]);
    expect(r.state.escaped).toBe(true);
    expect(isLost(L, r.state)).toBe(true);
  });
  it('do not rise any more once the goal is reached', () => {
    const L = up(['c.d.a.dl', 'd.c.b.c.', 'alalc.d.', 'b.d.a.c.'], { goals: { lanterns: 2 } }), r = go(L, swap(10, 14));
    expect(isWon(L, r.state)).toBe(true);
    expect(cellText(r.state.cells[3])).toBe('dl');
  });
  it('never light up where they would leave with the next move', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const L: Any = loadLevel({ rows: ['*.*.*.*.', '*.*.*.##', '*.*.*.##', '*l*.*.##'], seed, colors: 5, goals: { lanterns: 20 }, moves: 99 });
      let st: Any = initialState(L);
      for (let k = 0; k < 20 && !st.escaped; k++) {
        const r: Any = play(L, st, movesOf(L, st)[0]!);
        for (const s of r.steps) for (const { at } of s.lit) expect(at).not.toBe(3);
        st = r.state;
      }
    }
  });
  it('light up anew at the bottom, as many as there were at first but never more than are asked for', () => {
    const rows = [...Array.from({ length: 7 }, () => '*.'.repeat(8)), '*.*l*.*.*.*.*l*.'];
    for (let seed = 1; seed <= 10; seed++) {
      const L: Any = loadLevel({ rows, seed, colors: 6, goals: { lanterns: 5 }, moves: 99 }), rng = makeRng(seed);
      let st: Any = initialState(L);
      while (!isWon(L, st) && !st.escaped) {
        const all = movesOf(L, st), r: Any = play(L, st, all[Math.floor(rng() * all.length)]!), afloat = r.state.cells.filter(isLantern).length;
        for (const s of r.steps) for (const { at } of s.lit) expect(at).toBeGreaterThan(55);
        expect(afloat).toBeLessThanOrEqual(Math.max(2, goalsLeft(L, r.state).lanterns!));
        st = r.state;
      }
    }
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
  it('goes on after the goal until the moves are used up, and moves left are no points', () => {
    const L: Any = loadLevel({ rows: Array.from({ length: 8 }, () => '*.'.repeat(8)), seed: 5, colors: 5, goals: { points: 30 }, moves: 6 });
    let st: Any = initialState(L);
    for (let n = 1; n <= 6; n++) {
      expect(isOver(L, st)).toBe(false);
      st = go(L, movesOf(L, st)[0]!, st).state;
      expect([isWon(L, st), isLost(L, st), finalScore(L, st)]).toEqual([true, false, st.score]);
    }
    expect(isOver(L, st)).toBe(true);
  });
  it('a fuse that runs out after the goal ends the level and leaves the win; with the goal in the same move it is lost', () => {
    const rows = (fuse: string) => ['c.d.a.b.', `a.a.c.d${fuse}`, 'b.c.d.c.', 'c.b.a.a.', 'd.a.c.b.'];
    const L = level(rows('B'), { wide: true, goals: { points: 30 }, moves: 9 }), won = go(L, swap(2, 6)).state;
    expect([isWon(L, won), isOver(L, won)]).toEqual([true, false]);
    const next = go(L, movesOf(L, won)[0]!, won).state;
    expect([next.fused, isWon(L, next), isLost(L, next), isOver(L, next)]).toEqual([true, true, false, true]);
    const late = level(rows('A'), { wide: true, goals: { points: 30 }, moves: 9 });
    expect(isLost(late, go(late, swap(2, 6)).state)).toBe(true);
  });
  it('a puzzle is over with its board', () => {
    const L = level(['aaba', 'bbab'], { goals: { clear: true }, moves: 3 });
    expect(isOver(L, go(L, swap(2, 6)).state)).toBe(true);
  });
  it('a puzzle makes no special jewels', () => {
    const L = level(['aaba', 'bbab'], { goals: { clear: true }, moves: 1 }), r = go(L, swap(2, 6));
    expect(isWon(L, r.state)).toBe(true);
  });
});

describe('special jewels of the player\'s own', () => {
  it('count, those of a cascade do not', () => {
    const L = loadLevel({ rows: Array(8).fill('*.'.repeat(8)), colors: 4, seed: 11, goals: { points: 1e9 }, moves: 99 }) as Any, rng = makeRng(3);
    let st = initialState(L) as Any, own = 0, luck = 0;
    for (let n = 0; n < 60; n++) {
      const all = movesOf(L, st) as Any[], r = play(L, st, all[Math.floor(rng() * all.length)]) as Any;
      own += r.steps[0].made.length;
      luck += r.steps.slice(1).reduce((k: number, s: Any) => k + s.made.length, 0);
      expect(r.state.crafted).toBe(own);
      st = r.state;
    }
    expect([own > 0, luck > 0]).toEqual([true, true]);
  });
});
