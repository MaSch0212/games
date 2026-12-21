import { describe, expect, test } from 'vitest';
import { parse } from './rules.js';
import { solve } from './solver.js';
import { makeRng } from './random.js';

const col = (rows: string[], marks: string[], lines: unknown[] = []) => parse({ w: 1, h: rows.length, rows, marks, lines });

test('an open count next to one capped cell decides it at level 1', () => {
  const b = parse({ w: 2, h: 1, rows: ['Eh'], marks: ['n.'], lines: [] });
  const r = solve(b, { maxLevel: 1 });
  expect(r.solved).toBe(true);
  expect(r.state[1]).toBe(1);
  expect(r.steps.every((s) => s.level === 1)).toBe(true);
});

test('two line clues compared (a subset) need level 2', () => {
  // a b c down one column: a line from a (all three) says 1, a line from b (b and c) says 1, so a is empty
  const b = col(['e', 'h', 'e'], ['n', '.', 'q'], [[0, 0, 's', ''], [0, 1, 's', '']]);
  expect(solve(b, { maxLevel: 1 }).solved).toBe(false);
  const r = solve(b, { maxLevel: 2 });
  expect(r.solved).toBe(true);
  expect(r.steps[0].level).toBe(2);
  expect(r.steps[0].cells).toContain(0);
});

test('a capped cell keeps its clue to itself', () => {
  // a's count would say b is honey, but a is capped: nothing to go on
  const b = col(['e', 'h'], ['n', '.']);
  expect(solve(b).solved).toBe(false);
});

test('a decided empty cell shows its clue then', () => {
  // the line says the top cell is empty (0 from there on is wrong: 1); top empty decided by the line from b
  const b = col(['e', 'h'], ['n', '.'], [[0, 0, 's', '']]);
  // line from a: 1 over {a, b}; nothing decides a alone; with the honey total (1) still nothing: unsolved
  expect(solve(b).solved).toBe(false);
  const b2 = col(['e', 'h', 'h'], ['n', '.', '.'], [[0, 1, 's', '']]);
  // line from b: 2 over {b, c}: both honey; then total 2 makes a empty, a's clue agrees
  expect(solve(b2).solved).toBe(true);
});

test('{3} around a cell decides the honey that joins the run', () => {
  // centre (1,1): honey open at n (1,0) and se (2,2); ne (2,1) is the only cell that joins them into one run of 3
  const b = parse({ w: 3, h: 3, rows: ['.H.', 'eEh', 'eeH'], marks: ['...', 'qc.', 'qq.'], lines: [] });
  const r = solve(b, { maxLevel: 1, useTotal: false });
  expect(r.solved).toBe(true);
  expect(r.state[b.idx[1 * 3 + 2]]).toBe(1);
});

test('-2- around a cell rules out the cell that would join the two', () => {
  // centre (1,1) with -2-: honey open at n; capped ne and se, the rest empty open. ne would join n: so se is honey
  const b = parse({ w: 3, h: 3, rows: ['.H.', 'EEh', 'EEh'], marks: ['...', 'qa.', 'qq.'], lines: [] });
  // honey: ne (2,1) h and se (2,2) h in the layout would make n,ne,se a run: use a layout that is valid instead
  const ok = parse({ w: 3, h: 3, rows: ['.H.', 'EEe', 'EEh'], marks: ['...', 'qa.', 'qq.'], lines: [] });
  const r = solve(ok, { maxLevel: 1, useTotal: false });
  expect(r.solved).toBe(true);
  expect(r.state[ok.idx[1 * 3 + 2]]).toBe(0);
  expect(b.n).toBe(ok.n);
});

test('three clues in a chain need a trial', () => {
  // a+b = 1, b+c = 1, a+c+d = 1: if a were honey, c would be too and a+c+d would be 2. So a is empty.
  const b = parse({ w: 4, h: 1, rows: ['eheh'], marks: ['q.q.'], lines: [] });
  b.lines = [[0, 1], [1, 2], [0, 2, 3]].map((cells) => ({ cell: cells[0], dir: 's', mod: 1, cells }));
  expect(solve(b, { maxLevel: 2, useTotal: false }).solved).toBe(false);
  const r = solve(b, { maxLevel: 3, useTotal: false });
  expect(r.solved).toBe(true);
  expect(r.steps.some((s) => s.level === 3 && s.depth === 1)).toBe(true);
  expect(Array.from(r.state)).toEqual([0, 1, 0, 1]);
});

test('a level with two answers is not solved', () => {
  expect(solve(col(['h', 'e'], ['.', 'q'], [[0, 0, 's', '']])).solved).toBe(false);
});

test('the solver never decides a cell against the layout', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const rng = makeRng(seed);
    const w = 10, h = 8;
    const rows: string[] = [], marks: string[] = [];
    for (let y = 0; y < h; y++) {
      let r = '', m = '';
      for (let x = 0; x < w; x++) {
        const honey = rng() < 0.4, open = rng() < 0.2;
        r += honey ? (open ? 'H' : 'h') : open ? 'E' : 'e';
        m += honey ? (rng() < 0.3 ? 'r' : '.') : 'n';
      }
      rows.push(r); marks.push(m);
    }
    const b = parse({ w, h, rows, marks, lines: Array.from({ length: w }, (_, x) => [x, 0, 's', '']) });
    const res = solve(b);
    for (let c = 0; c < b.n; c++) if (res.state[c] >= 0) expect(res.state[c]).toBe(b.honey[c]);
  }
});

test('a clue holding two others that share no cells: the rest holds what is left (three clues as sets)', () => {
  // one column h e h e h, all hidden: a line over all five says 3, lines over the first two and the next two say 1 each
  const b = parse({ w: 1, h: 5, rows: ['h', 'e', 'h', 'e', 'h'], marks: ['.', 'q', '.', 'q', '.'], lines: [] });
  b.lines = [[0, 1, 2, 3, 4], [0, 1], [2, 3]].map((cells) => ({ cell: cells[0], dir: 's', mod: 1, cells }));
  const r = solve(b, { useTotal: false, maxLevel: 2 });
  const s = r.steps.find((x) => x.cells.includes(4));
  expect(s).toMatchObject({ level: 2, sets: true });
  expect(r.state[4]).toBe(1);
});

test('a clue covered by two others that hold just its honey: their other cells are empty (covered by two)', () => {
  // one column e h e e h e, all hidden: a line over cells 1-4 says 2; lines over 0-2 and 3-5 say 1 each, together 2:
  // all their honey lies in 1-4, so cells 0 and 5 are empty (no pair of the three says so)
  const b = parse({ w: 1, h: 6, rows: ['e', 'h', 'e', 'e', 'h', 'e'], marks: ['q', '.', 'q', 'q', '.', 'q'], lines: [] });
  b.lines = [[1, 2, 3, 4], [0, 1, 2], [3, 4, 5]].map((cells) => ({ cell: cells[0], dir: 's', mod: 1, cells }));
  const r = solve(b, { useTotal: false, maxLevel: 2 });
  const s = r.steps.find((x) => x.cells.includes(0));
  expect(s).toMatchObject({ level: 2, sets: true });
  expect(s!.cells).toContain(5);
  expect(r.state[0]).toBe(0);
  expect(r.state[5]).toBe(0);
});

test('a patch counts the honey among its cells: with its number the level solves, without it not', () => {
  // three capped cells down a column, the top two one patch holding 2: both honey, the third then by the total
  const lv = { w: 1, h: 3, rows: ['h', 'h', 'e'], marks: ['.', '.', '.'], lines: [] };
  expect(solve(parse(lv), { useTotal: false }).solved).toBe(false);
  const r = solve(parse({ ...lv, patches: ['a', 'a', '.'] }), { useTotal: false });
  expect(r.solved).toBe(false); // the third cell needs the total
  expect([r.state[0], r.state[1]]).toEqual([1, 1]);
  const all = solve(parse({ ...lv, patches: ['a', 'a', '.'] }));
  expect(all.solved).toBe(true);
  expect(all.steps.some((s: { kinds: string[] }) => s.kinds.includes('patch'))).toBe(true);
});

describe('local: a hard step within reach of the eye (hexcells.net bound)', () => {
  // campaign level tail-203 (Hard): solvable by three clues weighed together, not by pairs alone
  const level = {
    tier: 3, w: 16, h: 10,
    rows: ['................', '................', '.........heE....', '.......eE.eh....', '.......Eh...ee..', '.......Heheehh..', '.....Eh...eehh..', '....hEhh.Eeee...', '....hHhhe.h.....', '................'],
    marks: ['................', '................', '..........nn....', '.......nn.q.....', '.......a....nn..', '.......ra.nq....', '.....n....nn....', '.....c...nnnn...', '.....r..q.......', '................'],
    lines: [[7, 7, 'sw', ''], [13, 4, 'sw', ''], [12, 4, 's', 'c'], [7, 3, 's', ''], [5, 6, 'se', 'c']],
    patches: ['................', '................', '................', '................', '............aa..', '............aa..', '............aa..', '................', '................', '................'],
  };
  const local = { clues: 3, cells: 14, totalAt: 16 };

  test('three clues together solve it without a trial, every decision right', () => {
    const b = parse(level);
    const r = solve(b, { maxDepth: 1, local });
    expect(r.solved).toBe(true);
    expect(Array.from(r.state)).toEqual(Array.from(b.honey));
    expect(r.steps.some((s) => s.group && s.clues === 3)).toBe(true);
    expect(r.steps.some((s) => s.level === 3 && !s.group)).toBe(false);
  });

  test('two clues at most, or few capped cells per group, leave it unsolved', () => {
    expect(solve(parse(level), { maxDepth: 1, local: { ...local, clues: 2 } }).solved).toBe(false);
    expect(solve(parse(level), { maxDepth: 1, local: { ...local, cells: 6 } }).solved).toBe(false);
  });

  test('the honey total joins other clues only once totalAt cells or fewer are capped', () => {
    // (alone, when it settles every capped cell at once, it may come any time)
    const b = parse(level);
    const r = solve(b, { maxDepth: 1, local: { ...local, totalAt: 0 } });
    expect(r.steps.some((s) => s.level > 1 && s.kinds.includes('total'))).toBe(false);
  });

  test('random boards: what local decides is right', () => {
    const rng = makeRng(7);
    for (let k = 0; k < 40; k++) {
      const w = 6 + Math.floor(rng() * 4), h = 5 + Math.floor(rng() * 3);
      const rows = [], marks = [];
      for (let y = 0; y < h; y++) {
        let r = '', m = '';
        for (let x = 0; x < w; x++) {
          const honey = rng() < 0.45, open = rng() < 0.2;
          r += honey ? (open ? 'H' : 'h') : open ? 'E' : 'e';
          m += honey ? '.' : rng() < 0.15 ? 'q' : 'n';
        }
        rows.push(r); marks.push(m);
      }
      const b = parse({ w, h, rows, marks, lines: [] });
      const r = solve(b, { maxDepth: 1, local: { clues: 3, cells: 20, totalAt: 24 } });
      for (let c = 0; c < b.n; c++) if (r.state[c] >= 0) expect(r.state[c]).toBe(b.honey[c]);
    }
  });
});
