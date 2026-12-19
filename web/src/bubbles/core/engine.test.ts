import { describe, expect, it } from 'vitest';
import { BLAST, BOMB, BOMB_R, burn, cellChar, FLY, ICE, KEY, LOCK, METER, PAINT, cellX, cellY, chameleon, charCell, CLOUD, colorOf, countdown, featuresOf, initialState, isLost, lineCells, loadLevel, place, shoot, shotMask, starLimits, starsFor, STONE, swapped, trace, TURN } from './engine.js';
import { solve } from './solver.js';
import { candidate, levelSpecials } from './generator.js';
import { placeSpecials, ruleBreaks } from './specials.js';
import { composeLevel } from './compose.js';
import { structurePass } from './structure.js';
import { CAMPAIGN_TIERS, campaignSlots, CHAPTERS, SPECIALS, wantList } from './features.js';
import { TIERS } from './tiers.js';
import LEVELS0 from '../../../../server/internal/catalog/data/bubbles.json';
import SOLUTIONS from '../../../../tools/bubbles/levels/solutions.json';

/** The campaign as the app has it (the solutions are kept apart, in tools/bubbles/levels/solutions.json). */
const LEVELS = LEVELS0 as unknown as ({ id: string; chapter: string; wave?: number; tier: number; cols: number; rows: string[]; seed: number; par: number; shots: number; points: number; stars: number[]; goal?: string; powers?: boolean; pegs?: number[][] })[];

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

  it('gives stars by points: from the level\'s own lines, else from the best score known', () => {
    const def = { shots: 20, par: 10, points: 5000 };
    const l = starLimits(def);
    expect(l).toEqual({ one: 1500, two: 2500, three: 4000 });
    expect(starsFor(def, l.three)).toBe(3);
    expect(starsFor(def, l.three - 1)).toBe(2);
    expect(starsFor(def, l.one)).toBe(1);
    expect(starsFor(def, l.one - 1)).toBe(0); // a cleared board under one star is a lost level
    expect(starLimits({ ...def, stars: [1400, 2100, 3600] })).toEqual({ one: 1400, two: 2100, three: 3600 });
    expect(starLimits({ ...def, stars: [2100, 3600] })).toEqual({ one: 1050, two: 2100, three: 3600 }); // older levels
  });

  it('solves a small level', () => {
    const L = loadLevel({ cols: 9, rows: ['112233', '11223', '3311'], seed: 5, shots: 40 });
    const sol = solve(L, initialState(L))!;
    expect(sol).not.toBeNull();
    expect(sol.shots).toBeGreaterThan(0);
  });
});

describe('bubbles generator', () => {
  it('composes a level of the tier\'s size, and the structure pass keeps one bubble from holding too much', () => {
    for (const tier of [1, 3, 5]) {
      const comp: any = composeLevel({ seed: 11, tier });
      const [lo, hi] = TIERS[tier - 1].compose.cells;
      expect(comp.meta.cells).toBeGreaterThanOrEqual(lo * 0.8);
      expect(comp.meta.cells).toBeLessThanOrEqual(hi * 1.2);
      expect(composeLevel({ seed: 11, tier })!.rows).toEqual(comp.rows); // the same seed, the same level
      const st = structurePass(comp, 11, tier);
      expect(st.info.largest).toBeLessThanOrEqual(1);
      for (const row of st.rows) expect(row).toMatch(/^[1-6S.]+$/);
    }
  });

  it('makes a candidate that is judged, solved and given its stars', () => {
    let r: any = null;
    for (let seed = 1; seed < 40 && !r?.ok; seed++) r = candidate(1, seed);
    expect(r!.ok).toBe(true);
    const lv = r!.level!;
    const [p0, p1] = TIERS[0].judge.par;
    expect(lv.par).toBeGreaterThanOrEqual(p0);
    expect(lv.par).toBeLessThanOrEqual(p1);
    expect(lv.shots).toBeGreaterThanOrEqual(lv.par + 4);
    expect(lv.stars[1]).toBeGreaterThan(lv.stars[0]);
    expect(lv.stars[1]).toBeLessThanOrEqual(lv.points);
    const L = loadLevel(lv);
    let st = initialState(L);
    for (const m of lv.solution) { if (m.swap) st = swapped(st); st = shoot(L, st, m.deg)!.state; }
    expect(st.left).toBe(0);
    expect(st.shots).toBe(lv.par);
  });

  it('puts a feature level\'s special where the solution uses it', () => {
    let r: any = null;
    for (let seed = 1; seed < 60 && !r?.ok; seed++) r = candidate(2, seed, { feature: 'blast', stones: false, heavy: false });
    expect(r!.ok).toBe(true);
    expect(featuresOf(r!.level!)).toEqual(['blast']);
    expect(r!.test!.pass).toBe(true);
  });
});

describe('bubbles levels with several specials', () => {
  it('translates the old options into a list of specials, the goal and the power meter', () => {
    expect(levelSpecials({ feature: 'blast', mix: 'stone', bomb: true })).toMatchObject({ list: ['blast', 'stone', 'bomb'], main: 'blast', counts: { stone: 1 } });
    expect(levelSpecials({ feature: 'firefly', mix: 'ice' })).toMatchObject({ list: ['ice'], goal: 'fireflies', main: 'firefly' });
    expect(levelSpecials({ feature: 'powers' })).toMatchObject({ list: [], powers: true, main: 'powers' });
    expect(levelSpecials({ specials: ['ice', 'clear'], goal: 'fireflies' })).toMatchObject({ list: ['ice', 'clear'], main: 'ice', goal: 'fireflies' });
    expect(() => levelSpecials({ specials: ['ice', 'clear', 'blast', 'wild'] })).toThrow();
  });

  it('asks for many ice and blast bubbles in a heavy level, few as a side special', () => {
    const heavy = wantList(['ice', 'blast'], 5, 7, { heavy: true });
    expect(heavy.style).toEqual({ ice: 'heavy', blast: 'side' });
    expect(heavy.want.ice).toBeGreaterThanOrEqual(12);
    expect(heavy.want.blast).toBeLessThanOrEqual(3);
    const easy = wantList(['blast'], 1, 7, { heavy: true }).want.blast; // heavy is a range per tier, above the normal most
    expect(easy).toBeGreaterThanOrEqual(3);
    expect(easy).toBeLessThanOrEqual(4);
  });

  it('keeps clouds apart, ice in small separate clusters and glass in small panes', () => {
    const touching = (L: any, cells: Uint8Array, pick: (v: number) => boolean) => {
      // the sizes of the connected patches of cells that `pick` takes
      const seen = new Set<number>(), sizes: number[] = [];
      for (let i = 0; i < L.N; i++) {
        if (!pick(cells[i]) || seen.has(i)) continue;
        const g = [i];
        seen.add(i);
        for (let q = 0; q < g.length; q++) for (let k = 0; k < 6; k++) {
          const j = L.nb[g[q] * 6 + k];
          if (j >= 0 && pick(cells[j]) && !seen.has(j)) { seen.add(j); g.push(j); }
        }
        sizes.push(g.length);
      }
      return sizes;
    };
    let ice = 0, clouds = 0;
    for (const seed of [3, 5, 8, 13]) {
      const comp: any = composeLevel({ seed, tier: 5 });
      const st = structurePass(comp, seed, 5);
      const p = placeSpecials(st.rows, seed, { ice: 20, cloud: 3, clear: 10 }, { tier: 1, keys: st.keys, style: { ice: 'heavy', clear: 'heavy' } });
      const L = loadLevel({ cols: 11, rows: p.rows, seed, shots: 9 }), cells = initialState(L).cells;
      for (const n of touching(L, cells, (v) => v === CLOUD)) expect(n).toBe(1);
      for (const n of touching(L, cells, (v) => v > ICE && v <= ICE + 6)) expect(n).toBeLessThanOrEqual(4);
      for (const n of touching(L, cells, (v) => v === charCell('G'))) expect(n).toBeLessThanOrEqual(3);
      ice += p.placed.filter((x) => x.kind === 'ice').length;
      clouds += p.placed.filter((x) => x.kind === 'cloud').length;
    }
    expect(ice).toBeGreaterThanOrEqual(40); // a heavy Master level holds a lot of ice
    expect(clouds).toBeGreaterThanOrEqual(4);
  });

  it('keeps the placement rules with every mix of specials (adjacency, cluster, pane and chain sizes)', () => {
    const combos = [['cloud', 'countdown', 'chameleon'], ['turn', 'breaker', 'blast'], ['key', 'cloud', 'paint'], ['ice', 'clear', 'blast'],
      ['blast', 'wild', 'bomb'], ['countdown', 'cloud', 'key']];
    for (const list of combos) for (const tier of [2, 5]) for (let seed = 1; seed <= 6; seed++) {
      const comp: any = composeLevel({ seed, tier });
      const st = structurePass(comp, seed, tier);
      if (!st.rows.length) continue;
      const { want, style } = wantList(list, tier, seed, { heavy: true });
      for (const k of Object.keys(want)) want[k] += 2; // more than a level asks for: the rules must still hold
      const p = placeSpecials(st.rows, seed, want, { tier, keys: st.keys, style });
      expect(ruleBreaks(p.rows, undefined, style), `${list} tier ${tier} seed ${seed}`).toEqual([]);
    }
  }, 30000); // about 3 s on a desktop core; CI runs slower

  it('stores solutions that clear a pegs level in par shots (a landing angle that was traced, not between two)', () => {
    // pegs levels whose solution went astray at a bounce before the fix (an angle in a run's middle never traced)
    for (const [specials, tier, seed] of [[['pegs'], 5, 9], [['pegs'], 4, 20], [['pegs', 'bomb', 'ice'], 2, 10], [['pegs', 'bomb', 'ice'], 5, 8]] as const) {
      const r: any = candidate(tier, seed, { specials: [...specials] });
      if (!r.level) continue;
      const L = loadLevel({ ...r.level, shots: 200 });
      let st = initialState(L);
      for (const m of r.level.solution) { if (m.swap) st = swapped(st); const x: any = shoot(L, st, m.deg); expect(x).toBeTruthy(); st = x.state; }
      expect(st.left, `${specials} tier ${tier} seed ${seed}`).toBe(0);
      expect(r.level.solution.length).toBe(r.level.par);
    }
  }, 60000);

  it('never returns a candidate that breaks a placement rule', () => {
    const combos = [['ice', 'clear', 'blast'], ['turn', 'breaker'], ['cloud', 'key', 'countdown'], ['blast', 'chameleon']];
    for (const specials of combos) for (let seed = 1; seed <= 3; seed++) {
      const r: any = candidate(2, seed, { specials, heavy: true });
      expect(r.why).not.toContain('rule');
      if (r.level) expect(ruleBreaks(r.level.rows, undefined, r.style)).toEqual([]);
    }
  }, 60000);

  it('makes a level with two specials and the fireflies, each set off by the solution', () => {
    let r: any = null;
    // seed 4 is the first that passes (about 2 s on a desktop core; seeds 1 to 3 took as long again)
    for (let seed = 4; seed < 80 && !r?.ok; seed++) r = candidate(2, seed, { specials: ['ice', 'blast'], goal: 'fireflies' });
    expect(r!.ok).toBe(true);
    expect(featuresOf(r!.level!)).toEqual(expect.arrayContaining(['ice', 'blast', 'firefly']));
    expect(r!.uses.ice.used).toBeGreaterThan(0);
    expect(r!.uses.blast.used).toBeGreaterThan(0);
  }, 30000);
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

  it('does not set off a blast bubble when only a group next to it pops', () => {
    const L = level(['111B.....']);
    const r = place(L, { ...initialState(L), cur: 1 }, 9);
    expect(r.blasts).toEqual([]);
    expect(r.popped.sort((a, b) => a - b)).toEqual([0, 1, 2, 9]);
    expect(r.state.cells[3]).toBe(BLAST);
  });

  it('does not break a stone with a blast', () => {
    const L = level(['3BS......']);
    const r = place(L, { ...initialState(L), cur: 1 }, 9);
    expect(r.popped.sort((a, b) => a - b)).toEqual([0, 1, 9]);
    expect(r.state.left).toBe(0); // the stone stays, but need not go
  });

  it('pops the whole row of a row breaker that pops with its group', () => {
    const L = level(['111a2222.', '3.......']);
    const r = place(L, { ...initialState(L), cur: 1 }, 10);
    expect(r.rows).toEqual([0]);
    expect(r.popped.sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 10]);
    expect(r.dropped).toEqual([9]);
  });

  it('lets a wild bubble join the colour of the shot; a lone bubble of another colour beside it stays', () => {
    const L = level(['1W2......']);
    const r = place(L, { ...initialState(L), cur: 2 }, 3);
    expect(r.popped.sort((a, b) => a - b)).toEqual([1, 2, 3]);
    expect(r.state.cells[0]).toBe(1);
  });

  it('takes every other colour group of two or more beside a popping wild bubble along (a combo)', () => {
    const L = level(['11W2.....']);
    const r = place(L, { ...initialState(L), cur: 2 }, 4);
    expect(r.popped.sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4]);
    expect(r.combos).toEqual([1]);
  });

  it('sets off a big bomb next to a shot: it pops everything within three bubbles, not stones', () => {
    const L = level(['111S11111', '..X.....']);
    const r = place(L, { ...initialState(L), cur: 3 }, 12);
    expect(r.bombs).toEqual([11]);
    expect(r.popped).toContain(11);
    expect(r.popped).not.toContain(3);
    for (const i of r.popped) expect(Math.hypot(cellX(L, i) - cellX(L, 11), cellY(L, i) - cellY(L, 11))).toBeLessThanOrEqual(BOMB_R);
  });

  it('lets a bomb that is cut off fly to where it hangs again instead of falling', () => {
    const L = level(['11...333.', '2.......', 'X........']); // the bomb hangs from the 2, which hangs from the 1s
    const r = place(L, { ...initialState(L), cur: 1 }, 2);
    expect(r.dropped).toContain(9);
    expect(r.dropped).not.toContain(18);
    expect(r.moved).toHaveLength(1);
    expect(r.moved[0][0]).toBe(18);
    expect(r.state.cells[r.moved[0][1]]).toBe(BOMB);
  });

  it('bounces off a peg; a shot that comes back below the cannon is lost', () => {
    const L = level(['111......'], { pegs: [[3.5, 10, 5.5, 10]] });
    const st = initialState(L);
    const tr = trace(L, st, 90);
    expect(tr.blocked).toBe(true);
    expect(tr.path[1].y).toBeCloseTo(10 + 0.62, 6); // stopped by the peg's lower side
    expect(trace(L, st, 60).cell).toBeGreaterThanOrEqual(0); // past it
  });


  it('lists the features a level uses', () => {
    expect(featuresOf({ rows: ['1S2B', 'WaX'], pegs: [[1, 1, 2, 1]] })).toEqual(['stone', 'blast', 'breaker', 'wild', 'bomb', 'pegs']);
    expect(featuresOf({ rows: ['123'] })).toEqual([]);
  });
});

describe('bubbles levels', () => {
  it('follows the campaign layout: the chapters, then the waves, with three times Sokoban\'s tiers and unique ids', () => {
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
    expect([...new Set(LEVELS.map((l) => l.chapter))]).toEqual([...CHAPTERS, 'mixed']);
    expect(LEVELS.map((l: any) => [l.chapter, l.wave ?? null, l.tier])).toEqual(campaignSlots(1).map((x: any) => [x.chapter, x.wave ?? null, x.tier]));
    expect([1, 2, 3, 4, 5].map((t) => LEVELS.filter((l) => l.tier === t).length)).toEqual(CAMPAIGN_TIERS);
  });

  it('has a chapter\'s special in each of its levels and nothing of a later chapter; the basics are plain', () => {
    CHAPTERS.forEach((ch, k) => {
      const known = new Set([...CHAPTERS.slice(1, k + 1), 'stone']);
      for (const l of LEVELS.filter((x) => x.chapter === ch) as any[]) {
        const fs = featuresOf(l).filter((f) => f !== 'firefly' && f !== 'powers');
        if (ch === 'basics') expect(fs).toEqual([]);
        else if (SPECIALS.includes(ch)) expect(fs).toContain(ch);
        for (const x of fs) expect(known.has(x)).toBe(true);
        if (ch === 'firefly') expect(l.goal).toBe('fireflies');
        if (ch === 'powers') expect(l.powers).toBe(true);
      }
    });
    // at most 3 specials in a mixed level, besides the stones of its look (stone chains, anchor ceilings)
    for (const l of LEVELS.filter((x) => x.chapter === 'mixed')) {
      expect(featuresOf(l).filter((f) => f !== 'firefly' && f !== 'powers' && f !== 'stone').length).toBeLessThanOrEqual(3);
    }
  });

  it('stores its best score and star lines', () => {
    for (const l of LEVELS) {
      expect(l.stars[0]).toBeLessThan(l.stars[1]);
      expect(l.stars[1]).toBeLessThan(l.stars[2]);
      expect(l.stars[2]).toBeLessThanOrEqual(l.points);
      expect(l.shots).toBeGreaterThanOrEqual(l.par + 4);
    }
  });

  it.each(LEVELS.map((l, i) => [i + 1, l] as const))('level %i replays its solution in par shots', (_n, def) => {
    const L = loadLevel(def);
    let st = initialState(L);
    for (const m of (SOLUTIONS as Record<string, { solution: { deg: number; swap: boolean }[] }>)[def.id].solution) {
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

describe('bubbles later specials: clouds, turning breakers, countdowns, chameleons', () => {
  // cols 9: row 0 is cells 0-8, row 1 cells 9-16, row 2 cells 18-26, row 3 cells 27-34
  it('writes and reads every cell value as one letter', () => {
    const values = [CLOUD, TURN, TURN + 1, TURN + 2, countdown(1), countdown(9), chameleon(1, 2), chameleon(6, 5)];
    for (const v of values) expect(charCell(cellChar(v))).toBe(v);
    expect(featuresOf({ rows: ['C', 'H', cellChar(countdown(3)), cellChar(chameleon(3, 4))] })).toEqual(['cloud', 'turn', 'countdown', 'chameleon']);
    expect([colorOf(countdown(5)), colorOf(chameleon(3, 5)), colorOf(CLOUD), colorOf(TURN)]).toEqual([0, 3, 0, 0]);
  });

  it('pops a cloud when a shot lands next to it; what hung from it falls', () => {
    const L = level(['.........', '.C.......', '.11......']);
    const st = initialState(L);
    expect(st.left).toBe(2); // the cloud need not go
    const r = place(L, { ...st, cur: 2 }, 9);
    expect(r.popped).toEqual([10]);
    expect(r.dropped.sort((a, b) => a - b)).toEqual([9, 19, 20]);
    expect(r.state.left).toBe(0);
  });

  it('keeps a cloud when only a group beside it pops, and it holds what hangs from it', () => {
    const L = level(['1........', '1C.......', '.3.......']);
    const r = place(L, { ...initialState(L), cur: 1 }, 18);
    expect(r.popped.sort((a, b) => a - b)).toEqual([0, 9, 18]);
    expect(r.dropped).toEqual([]);
    expect(r.state.cells[10]).toBe(CLOUD);
    expect(r.state.left).toBe(1);
  });

  it('lets a cloud go when no bubble is left beside it', () => {
    const L = level(['111......', '.C.......']);
    const r = place(L, { ...initialState(L), cur: 1 }, 3);
    expect(r.popped.sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 10]);
    expect(r.state.cells[10]).toBe(0);
  });

  it('sets off a turning breaker next to a shot along its line now, and turns it after every shot', () => {
    const L = level(['22H22....']);
    const r = place(L, { ...initialState(L), cur: 1 }, 10);
    expect(r.lines).toEqual([[2, 0]]);
    expect(r.popped.sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4]);
    expect(r.dropped).toEqual([10]);
    const K = level(['1H1......']);
    let st = initialState(K);
    st = place(K, { ...st, cur: 1 }, 6).state;
    expect(st.cells[1]).toBe(TURN + 1);
    st = place(K, { ...st, cur: 1 }, 7).state;
    expect(st.cells[1]).toBe(TURN + 2);
    st = place(K, swapped(st), 8).state;
    expect(st.cells[1]).toBe(TURN);
  });

  it('follows the two diagonals of the grid from wall to wall', () => {
    const L = level(['111111111', '11111111', '111111111', '11111111']);
    const on = (d: number, minRow = 0) => lineCells(L, 10, d, minRow).filter((i: number) => i < 36).sort((a: number, b: number) => a - b);
    expect(on(1)).toEqual([2, 10, 19, 27]);
    expect(on(2)).toEqual([1, 10, 20, 29]);
    expect(on(2, 1)).toEqual([10, 20, 29]); // not above the screen
  });

  it('counts a countdown down with every shot; at zero it and every bubble around it turn to stone', () => {
    const L = level([cellChar(countdown(2)) + '2.......', '3........']);
    let st = initialState(L);
    let r = place(L, { ...st, cur: 2 }, 5);
    expect(r.state.cells[0]).toBe(countdown(1));
    r = place(L, { ...r.state, cur: 2 }, 7);
    expect(r.state.cells[0]).toBe(STONE);
    expect(r.state.cells[1]).toBe(STONE); // its neighbour in its row
    expect(r.state.cells[9]).toBe(STONE); // and the one below
    expect(r.state.cells[5]).toBe(2); // farther away: untouched
    expect(r.turned.sort((a: number, b: number) => a - b)).toEqual([0, 1, 9]);
    expect(r.state.left).toBe(2);
  });

  it('pops a countdown when a shot lands next to it, not when a group beside it pops', () => {
    const L = level([cellChar(countdown(1)) + '11......', '1........']);
    let r = place(L, { ...initialState(L), cur: 1 }, 3); // the group of 1s beside it pops; it runs out
    expect(r.popped).not.toContain(0);
    expect(r.state.cells[0]).toBe(STONE);
    r = place(L, { ...initialState(L), cur: 2 }, 9); // a shot right below it
    expect(r.popped).toEqual([0]);
    expect(r.turned).toEqual([]);
  });

  it('swaps a chameleon between its two colours after every shot; it pops as the colour it has', () => {
    const L = level([cellChar(chameleon(1, 2)) + '22......']);
    let r = place(L, { ...initialState(L), cur: 1 }, 6);
    expect(r.popped).toEqual([]);
    expect(colorOf(r.state.cells[0])).toBe(2);
    r = place(L, { ...r.state, cur: 2 }, 3);
    expect(r.popped.sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
  });
});

describe('ice, clear bubbles, paint, keys and locks, fireflies', () => {
  const ch = (v: number) => cellChar(v);
  const num = (a: number[]) => a.slice().sort((x, y) => x - y);

  it('keeps ice out of groups; a pop beside it melts it and the ice it touches', () => {
    const L = level(['11' + ch(ICE + 2) + ch(ICE + 3) + '.....', '........', '.....2' + ch(ICE + 2) + '..']);
    expect(charCell(ch(ICE + 2))).toBe(ICE + 2);
    const r = place(L, { ...initialState(L), cur: 1 }, 9); // pops 0, 1, 9: the ice at 2 melts, and the 3 beside it
    expect(num(r.popped)).toEqual([0, 1, 9]);
    expect(num(r.melted)).toEqual([2, 3]);
    expect(r.state.cells[2]).toBe(2);
    expect(r.state.cells[3]).toBe(3);
    // a group passes ice by: the 2 beside frozen 2s does not pop with them
    const L2 = level([ch(ICE + 2) + '2.......']);
    expect(place(L2, { ...initialState(L2), cur: 2 }, 2).popped).toEqual([]);
  });

  it('gives a clear bubble the colour that popped beside it', () => {
    const L = level(['11G......']);
    expect(featuresOf(L.def)).toContain('clear');
    const r = place(L, { ...initialState(L), cur: 1 }, 9);
    expect(r.tinted).toEqual([2]);
    expect(r.state.cells[2]).toBe(1);
  });

  it('splashes the shot\'s colour from a paint bucket beside it, two cells around, after the shot\'s pop', () => {
    // row 0: 2 3 4 5 2 3 4 5 2; the bucket at 13 (row 1); the shot of 1 lands at 22, below it
    const L = level(['234523452', '2345' + ch(PAINT) + '345', '2.......2', '.........']);
    expect(featuresOf(L.def)).toContain('paint');
    const r = place(L, { ...initialState(L), cur: 1 }, 22);
    expect(r.popped).toEqual([13]); // only the bucket, used up: the painted bubbles stay, for the next shot
    expect(r.painted.length).toBeGreaterThanOrEqual(8);
    for (const i of r.painted) expect(r.state.cells[i]).toBe(1);
    expect(r.state.cells[0]).toBe(2); // three steps away: as it was
  });

  it('paints after the shot\'s group has popped: what popped is not painted', () => {
    // the shot at 10 touches the 1 at 1, the 1 at 9 and the bucket at 2: the three 1s pop, then the 3 and the 4 turn 1
    const L = level(['31' + ch(PAINT) + '4.....', '1........']);
    const r = place(L, { ...initialState(L), cur: 1 }, 10);
    expect(r.popped.slice().sort((a: number, b: number) => a - b)).toEqual([1, 2, 9, 10]);
    expect(r.painted.slice().sort((a: number, b: number) => a - b)).toEqual([0, 3]);
    expect(r.state.cells[0]).toBe(1);
  });

  it('a blast pops a paint bucket without a splash', () => {
    const L = level(['23' + ch(PAINT) + '45....']);
    const r = place(L, { ...initialState(L), cur: 1 }, 12, 'blast'); // a blast shot beside the bucket
    expect(r.popped).toContain(3);
    expect(r.painted).toEqual([]);
  });

  it('pins a lock: it never pops, holds what hangs from it, and opens when a key of its colour pops', () => {
    const L = level(['...33....', '...' + ch(LOCK + 2) + '....', '....2....']);
    let r = place(L, { ...initialState(L), cur: 3 }, 5); // the 3s pop; the lock holds itself and the 2 below it
    expect(num(r.popped)).toEqual([3, 4, 5]);
    expect(r.dropped).toEqual([]);
    expect(r.state.cells[12]).toBe(LOCK + 2);
    const K = level(['11' + ch(KEY + 1) + '...' + ch(LOCK + 1) + '..']);
    r = place(K, { ...initialState(K), cur: 1 }, 3);
    expect(r.keys).toEqual([2]);
    expect(r.opened).toEqual([6]);
    expect(r.state.cells[6]).toBe(1);
  });

  it('sends a key cut off to a free spot beside a bubble of its colour', () => {
    const L = level(['22.....1.', ch(KEY + 1) + '.......']);
    const r = place(L, { ...initialState(L), cur: 2 }, 2);
    expect(r.moved.length).toBe(1);
    const to = r.moved[0][1];
    expect(r.state.cells[to]).toBe(KEY + 1);
    expect(Array.from({ length: 6 }, (_, k) => L.nb[to * 6 + k])).toContain(7);
  });

  it('wins a level of fireflies when every firefly is free, and what is left falls and scores', () => {
    const L = level([ch(FLY + 1) + '11..3....'], { goal: 'fireflies' });
    const st = initialState(L);
    expect(st.left).toBe(1);
    const r = place(L, { ...st, cur: 1 }, 3);
    expect(r.freed).toEqual([0]);
    expect(r.state.left).toBe(0);
    expect(r.state.cells[5]).toBe(0);
    expect(r.dropped).toContain(5);
    expect(r.score.drop.reduce((a: number, b: number) => a + b, 0)).toBeGreaterThan(0);
  });
});

describe('power-ups', () => {
  const P = (rows: string[]) => level(rows, { powers: true });

  it('fills the meter with what falls and gives a charge when it is full', () => {
    // a 1 holds two rows of 2s: popping it drops them all
    const L = P(['.11......', '22222222', '222222222']);
    const r = place(L, { ...initialState(L), cur: 1 }, 0);
    expect(r.dropped.length).toBeGreaterThanOrEqual(METER);
    expect(r.state.charges).toBe(1);
    expect(r.charged).toBe(1);
  });

  it('fires a blast shot without moving the cannon on', () => {
    const L = P(['111111111', '22222222']);
    const st = { ...initialState(L), charges: 1 };
    const r = place(L, st, 20, 'blast');
    expect(r.blasts).toEqual([20]);
    expect(r.state.cur).toBe(st.cur);
    expect(r.state.next).toBe(st.next);
    expect(r.state.rng).toBe(st.rng);
    expect(r.state.charges).toBe(0);
    expect(r.state.shots).toBe(1);
  });

  it('a rainbow shot takes the biggest group beside it and pops with it, and the groups it touches', () => {
    const L = P(['222.11...']);
    const r = place(L, { ...initialState(L), charges: 1 }, 3, 'wild');
    expect(r.color).toBe(2);
    expect(r.popped.slice().sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('a fireball burns a straight line, stones too', () => {
    const L = P(['1111S1111', '11111111']);
    const r = burn(L, { ...initialState(L), charges: 1 }, 90);
    expect(r.popped).toContain(4);
    expect(r.state.cells[4]).toBe(0);
    expect(r.path.length).toBe(2);
    expect(r.state.charges).toBe(0);
  });
});
