import { describe, expect, it } from 'vitest';
import { cellX, featuresOf, initialState, isLost, loadLevel, place, shoot, shotMask, starLimits, starsFor, STONE, swapped, trace } from './engine.js';
import { classify } from './classify.js';
import { solve } from './solver.js';
import { makeGrid } from './generator.js';
import LEVELS from '../levels.json';

const level = (rows: string[], extra: object = {}) => loadLevel({ cols: 9, rows, seed: 1, shots: 30, ...extra });

describe('bubbles screen top', () => {
  it('blocks a shot that would stick to nothing at the top of the screen, and takes one held by a bubble', () => {
    // a pillar 3 wide, 20 rows tall: the ceiling is far above the screen
    const rows = Array.from({ length: 20 }, (_, r) => (r & 1 ? '....12....' : '....121....'));
    const L = loadLevel({ cols: 11, rows, seed: 3, shots: 30 });
    const st = initialState(L);
    expect(st.top).toBeGreaterThan(0);
    const angles = Array.from({ length: 161 }, (_, k) => 10 + k);
    const blocked = angles.filter((d) => trace(L, st, d).blocked);
    expect(blocked.length).toBeGreaterThan(0); // past the pillar, up to the top of the screen
    for (const d of blocked) {
      const tr = trace(L, st, d);
      expect(tr.cell).toBe(-1);
      expect(tr.path[tr.path.length - 1].y).toBeCloseTo(st.top * Math.sqrt(3) / 2, 6);
      expect(shoot(L, st, d)).toBeNull();
    }
    expect(angles.some((d) => trace(L, st, d).cell >= 0)).toBe(true); // the pillar can be hit
  });
});

describe('bubbles engine', () => {
  it('pops a group of three and drops what hung from it', () => {
    // a red pair hangs from the ceiling, a green bubble hangs below it
    const L = level(['11.......', '3.......', '.........']);
    const st = { ...initialState(L), cur: 1 };
    // the cell next to the pair in row 0 (col 2) completes the group
    const r = place(L, st, 2);
    expect(r.popped.sort()).toEqual([0, 1, 2]);
    expect(r.dropped).toEqual([9]); // the green one in row 1
    expect(r.state.left).toBe(0);
  });

  it('keeps a pair that does not pop', () => {
    const L = level(['1........']);
    const st = { ...initialState(L), cur: 1 };
    const r = place(L, st, 1);
    expect(r.popped).toEqual([]);
    expect(r.state.left).toBe(2);
    expect(r.state.shots).toBe(1);
  });

  it('bounces off the side walls', () => {
    const L = level(['111111111']);
    const st = initialState(L);
    const straight = trace(L, st, 90);
    expect(straight.path).toHaveLength(2);
    const banked = trace(L, st, 30); // flat to the right: hits the right wall first
    expect(banked.path.length).toBeGreaterThan(2);
    expect(banked.path[1].x).toBeCloseTo(8.5, 5);
    expect(banked.cell).toBeGreaterThanOrEqual(9); // sticks below the top row
  });

  it('lands straight up under the middle bubble', () => {
    const L = level(['111111111']);
    const r = trace(L, initialState(L), 90);
    // row 1 is shifted: a shot dead on the middle bubble settles on one of the two cells below it
    expect([4, 5]).toContain(cellX(L, r.cell));
    expect(r.cell).toBeGreaterThanOrEqual(9);
  });

  it('swaps the current and the next bubble', () => {
    const L = level(['123123123']);
    const st = initialState(L);
    const s = swapped(st);
    expect([s.cur, s.next]).toEqual([st.next, st.cur]);
  });

  it('draws only colours still on the board', () => {
    const L = level(['222222222', '33333333']);
    const st = { ...initialState(L), cur: 3 };
    // popping all of row 1 leaves only colour 2: the next bubbles are 2
    const r = shoot(L, st, 90)!;
    expect(r.popped.length).toBeGreaterThanOrEqual(3);
    expect(r.state.cur).toBe(2);
    expect(r.state.next).toBe(2);
  });

  it('reloads the cannon when the colour coming up left the board, without a shot', () => {
    const L = level(['222222222', '33333333']);
    const st = { ...initialState(L), cur: 3, next: 3 };
    const r = shoot(L, st, 90)!; // pops all of colour 3
    expect(r.reloaded).toBe(3);
    expect(r.state.cur).toBe(2);
    expect(r.state.shots).toBe(1);
    const keep = place(L, { ...initialState(L), cur: 2, next: 2 }, 18); // colour 2 stays on the board
    expect(keep.reloaded).toBe(0);
  });

  it('is lost when the shots run out', () => {
    const L = level(['1..2..3..'], { shots: 1 });
    const r = shoot(L, initialState(L), 90)!;
    expect(isLost(L, r.state)).toBe(true);
  });

  it('gives stars by the bubbles left', () => {
    const def = { shots: 20, par: 10 };
    const l = starLimits(def);
    expect(l.three).toBeGreaterThan(l.two);
    expect(starsFor(def, l.three)).toBe(3);
    expect(starsFor(def, l.three - 1)).toBe(2);
    expect(starsFor(def, 0)).toBe(1);
  });

  it('solves and classifies a small level', () => {
    const rows = makeGrid({ seed: 5, rows: 5, colors: 3, clump: 0.6 });
    const L = loadLevel({ cols: 9, rows, seed: 5, shots: 40 });
    const sol = solve(L, initialState(L))!;
    expect(sol).not.toBeNull();
    const def = { ...L.def, shots: sol.shots + 6, par: sol.shots };
    const k = classify(loadLevel(def), initialState(loadLevel(def)), { games: 4 });
    expect(k.tier).toBeGreaterThanOrEqual(1);
    expect(k.tier).toBeLessThanOrEqual(5);
  });
});

describe('bubbles special bubbles', () => {
  // cols 9: row 0 is cells 0-8, row 1 cells 9-16 (cell 9 touches 0 and 1)
  it('drops a stone when what it hangs from pops; it never pops and has no colour to draw', () => {
    const L = level(['11.......', 'S.......']);
    const st = { ...initialState(L), cur: 1 };
    expect(st.cells[9]).toBe(STONE);
    expect(shotMask(L, st.cells)).toBe(1 << 1);
    const r = place(L, st, 2);
    expect(r.popped.sort((a, b) => a - b)).toEqual([0, 1, 2]);
    expect(r.dropped).toEqual([9]);
    expect(r.state.left).toBe(0);
  });

  it('sets off a blast bubble next to where a shot lands, and blasts set off each other', () => {
    const L = level(['3BB3.....']);
    const r = place(L, { ...initialState(L), cur: 1 }, 9);
    expect(r.blasts).toEqual([1, 2]);
    expect(r.popped.sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 9]);
    expect(r.state.left).toBe(0);
  });

  it('does not break a stone with a blast', () => {
    const L = level(['3BS......']);
    const r = place(L, { ...initialState(L), cur: 1 }, 9);
    expect(r.popped.sort((a, b) => a - b)).toEqual([0, 1, 9]);
    expect(r.state.left).toBe(1);
  });

  it('pops the whole row of a row breaker that pops with its group', () => {
    const L = level(['111a2222.', '3.......']);
    const r = place(L, { ...initialState(L), cur: 1 }, 10);
    expect(r.rows).toEqual([0]);
    expect(r.popped.sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 10]);
    expect(r.dropped).toEqual([9]);
  });

  it('lets a wild bubble join the colour of the shot, but not carry it into another colour', () => {
    const L = level(['1W2......']);
    const r = place(L, { ...initialState(L), cur: 2 }, 3);
    expect(r.popped.sort((a, b) => a - b)).toEqual([1, 2, 3]);
    expect(r.state.cells[0]).toBe(1);
  });

  it('bounces off a peg; a shot that comes back below the cannon is lost', () => {
    const L = level(['111......'], { pegs: [[3.5, 10, 5.5, 10]] });
    const st = initialState(L);
    const tr = trace(L, st, 90);
    expect(tr.blocked).toBe(true);
    expect(tr.path[1].y).toBeCloseTo(10 + 0.62, 6); // stopped by the peg's lower side
    expect(trace(L, st, 60).cell).toBeGreaterThanOrEqual(0); // past it
  });

  it('takes a shot through a side-wall portal to the other wall, the same way on', () => {
    const L = level(['111111111'], { portals: [[0, 20]] });
    const tr = trace(L, initialState(L), 150);
    const k = tr.path.findIndex((p) => p.jump);
    expect(k).toBeGreaterThan(0);
    expect(tr.path[k - 1].x).toBeCloseTo(0.5, 6);
    expect(tr.path[k].x).toBeCloseTo(8.5, 6);
    expect(tr.path[k].y).toBeCloseTo(tr.path[k - 1].y, 6);
  });

  it('joins portals at different heights, as far along the other one as the shot went in', () => {
    const L = level(['111111111'], { portals: [[9, 11.5, 3, 5.5]] }); // left low, right high
    const tr = trace(L, initialState(L), 140);
    const k = tr.path.findIndex((p) => p.jump);
    expect(k).toBeGreaterThan(0);
    const yIn = tr.path[k - 1].y, yOut = tr.path[k].y;
    expect(yIn).toBeGreaterThan(9); expect(yIn).toBeLessThan(11);
    expect(yOut).toBeCloseTo(yIn - 6, 6);
  });

  it('sticks a shot to a bubble against the wall where it comes out of a portal', () => {
    const L = level(['1........', '.......', '.........', '.......', '.........', '.......', '........2'], { portals: [[9, 11, 4.5, 6.5]] }); // in at 10.5, out at 6, beside the 2
    const tr = trace(L, initialState(L), 140);
    expect(tr.path.some((p) => p.jump)).toBe(true);
    expect(tr.cell).toBeGreaterThanOrEqual(0);
    expect(Math.floor(tr.cell / L.W)).toBeGreaterThanOrEqual(5);
  });

  it('lists the features a level uses', () => {
    expect(featuresOf({ rows: ['1S2B', 'Wa'], pegs: [[1, 1, 2, 1]], portals: [[1, 2]] })).toEqual(['stone', 'blast', 'breaker', 'wild', 'pegs', 'portals']);
    expect(featuresOf({ rows: ['123'] })).toEqual([]);
  });
});

describe('bubbles levels', () => {
  it('has the basics, a chapter per feature and the challenge, each from easy to hard, with unique ids', () => {
    const chapters = ['basics', 'stone', 'blast', 'breaker', 'wild', 'pegs', 'portals', 'challenge'];
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
    expect([...new Set(LEVELS.map((l) => l.chapter))]).toEqual(chapters);
    for (const ch of chapters) {
      const tiers = LEVELS.filter((l) => l.chapter === ch).map((l) => l.tier);
      expect([...tiers].sort()).toEqual(tiers);
    }
    // a feature chapter has that feature in every level, and nothing newer
    for (const f of chapters.slice(1, -1)) for (const l of LEVELS.filter((x) => x.chapter === f)) expect(featuresOf(l)).toEqual([f]);
    for (const l of LEVELS.filter((x) => x.chapter === 'basics' || x.chapter === 'challenge')) expect(featuresOf(l)).toEqual([]);
  });

  it.each(LEVELS.map((l, i) => [i + 1, l] as const))('level %i replays its solution in par shots', (_n, def) => {
    const L = loadLevel(def);
    let st = initialState(L);
    for (const m of def.solution) {
      if (m.swap) st = swapped(st);
      const r = shoot(L, st, m.deg);
      expect(r).not.toBeNull();
      st = r!.state;
    }
    expect(st.left).toBe(0);
    expect(st.shots).toBe(def.par);
    expect(def.shots).toBeGreaterThan(def.par);
  });
});
