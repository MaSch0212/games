import { expect, test } from 'vitest';
import { parse } from './rules.js';
import { gradeOf, mixOf, solve } from './solver.js';
import { makeRng } from './random.js';
import data from '../../../../server/internal/catalog/data/hive.json';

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

test('three clues in a chain are taken together: of line clues, a step of grade 5', () => {
  // a+b = 1, b+c = 1, a+c+d = 1: if a were honey, c would be too and a+c+d would be 2. So a is empty.
  const b = parse({ w: 4, h: 1, rows: ['eheh'], marks: ['q.q.'], lines: [] });
  b.lines = [[0, 1], [1, 2], [0, 2, 3]].map((cells) => ({ cell: cells[0], dir: 's', mod: 1, cells }));
  // (three line clues: two or more of them among three clues are never Expert's work)
  expect(solve(b, { scale: 4, useTotal: false }).solved).toBe(false);
  const r = solve(b, { scale: 5, useTotal: false });
  expect(r.solved).toBe(true);
  expect(r.steps.find((s) => s.grade > 1)).toMatchObject({ level: 2, grade: 5, tech: 'three', spots: 1, spotsLeft: 0 });
  expect(Array.from(r.state)).toEqual([0, 1, 0, 1]);
});

const lined = (rows: string[], lines: number[][]) => {
  const b = parse({ w: 1, h: rows.length, rows, marks: rows.map((r) => (r === 'h' ? '.' : 'q')), lines: [] });
  b.lines = lines.map((cells) => ({ cell: cells[0], dir: 's', mod: 1, cells }));
  return b;
};

test('one clue inside another: the rest holds what is left (grade 2, Medium)', () => {
  // a line over three cells says 1, a line over the first two says 1: the third is empty
  const b = lined(['h', 'e', 'e'], [[0, 1, 2], [0, 1]]);
  expect(solve(b, { scale: 1, useTotal: false }).state[2]).toBe(-1);
  const r = solve(b, { scale: 2, useTotal: false });
  expect(r.steps[0]).toMatchObject({ level: 2, grade: 2, tech: 'inside', cells: [2] });
  expect(r.state[2]).toBe(0);
  expect(r.why.get(2)!.sort()).toEqual(['l0', 'l1']);
  expect(r.how.get(2)).toBe('inside');
});

test('two clues that overlap: "one of the shared cells is honey, so ..." (grade 3, Hard)', () => {
  // a 2 over cells 0-2 and a 1 over cells 1-3: at least one of 1 and 2 is honey, so 3 is empty and 0 is honey
  const b = lined(['h', 'h', 'e', 'e'], [[0, 1, 2], [1, 2, 3]]);
  expect(solve(b, { scale: 2, useTotal: false }).steps).toEqual([]);
  const r = solve(b, { scale: 3, useTotal: false });
  expect(r.steps[0]).toMatchObject({ level: 2, grade: 3, tech: 'overlap' });
  expect([r.state[0], r.state[3]]).toEqual([1, 0]);
});

test('a clue and the honey left: the cells it does not count are settled (grade 2 near the end)', () => {
  // five capped cells, two honey: a line over the first three says 2, so the other two are empty
  const b = lined(['h', 'e', 'h', 'e', 'e'], [[0, 1, 2]]);
  expect(solve(b, { scale: 5, useTotal: false }).steps).toEqual([]);
  const r = solve(b, { scale: 2 });
  expect(r.steps[0]).toMatchObject({ grade: 2, tech: 'count' });
  expect(r.steps[0].cells.sort()).toEqual([3, 4]);
  expect(r.why.get(3)).toEqual(['l0', 'total']);
});

test('the window of clues sets the grade: wider windows are harder', () => {
  expect(gradeOf(2, 'in', false, 10, false)).toBe(2);
  expect(gradeOf(2, 'in', false, 11, false)).toBe(3);
  expect(gradeOf(2, 'over', false, 10, false)).toBe(3);
  expect(gradeOf(2, 'over', false, 14, false)).toBe(4);
  expect(gradeOf(2, 'over', false, 21, false)).toBe(0);
  expect(gradeOf(2, 'in', true, 8, false)).toBe(3);
  expect(gradeOf(3, 'holds', false, 12, false)).toBe(3);
  expect(gradeOf(3, 'mix', false, 12, false)).toBe(4);
  expect(gradeOf(3, 'mix', false, 18, false)).toBe(5);
  expect(gradeOf(3, 'mix', false, 19, false)).toBe(0);
  expect(gradeOf(1, 'apart', false, 10, true)).toBe(2);
  expect(gradeOf(3, 'apart', false, 24, true)).toBe(5);
});

test('three clues are graded by what they are: three kinds or two line clues are Master work', () => {
  // (the owner's second test round, docs/hive-difficulty.md: a line clue's caps lie far from the others)
  const of = (kinds: string[], tiling = 'hex') => mixOf(kinds.map((plain) => ({ plain })), tiling);
  const cells = of(['count', 'count', 'count']);
  expect(cells).toMatchObject({ kinds: 1, lines: 0, cells: 3 });
  expect(gradeOf(3, 'mix', false, 12, false, cells)).toBe(4);
  expect(gradeOf(3, 'mix', false, 12, false, of(['count', 'count', 'line']))).toBe(4); // two kinds, one line clue
  expect(gradeOf(3, 'mix', false, 12, false, of(['count', 'patch', 'patch']))).toBe(4);
  expect(gradeOf(3, 'mix', false, 12, false, of(['count', 'line', 'line']))).toBe(5); // two line clues
  expect(gradeOf(3, 'mix', false, 12, false, of(['radius', 'line', 'count']))).toBe(5); // three kinds
  expect(gradeOf(3, 'holds', false, 12, false, of(['radius', 'line', 'patch']))).toBe(5); // also when one holds the others
  expect(gradeOf(3, 'holds', false, 12, false, cells)).toBe(3);
  expect(gradeOf(3, 'mix', false, 19, false, of(['radius', 'line', 'count']))).toBe(0); // (never past the ladder's window)
  // three clues with the honey left are Master work whatever they are, and only when they share nothing
  expect(gradeOf(3, 'apart', false, 14, true, cells)).toBe(5);
  expect(gradeOf(3, 'apart', false, 24, true, cells)).toBe(5);
  expect(gradeOf(3, 'apart', false, 25, true, cells)).toBe(0);
  expect(gradeOf(3, 'apart', false, 14, true, of(['line', 'line', 'line']))).toBe(5);
  expect(gradeOf(3, 'apart', false, 14, true, of(['count', 'count', 'line']))).toBe(5);
  expect(gradeOf(3, 'over', false, 10, true, cells)).toBe(0);
  // (two clues with it stay Expert's to 18 caps apart, 14 overlapping)
  expect(gradeOf(2, 'apart', false, 18, true, of(['count', 'count']))).toBe(4);
  expect(gradeOf(2, 'over', false, 14, true, of(['count', 'line']))).toBe(4);
  // two clues are as they were, whatever they are
  expect(gradeOf(2, 'over', false, 10, false, of(['line', 'patch']))).toBe(3);
});

test('on octagons and blocks three clues are a grade higher; on blocks two clues with a patch are never Medium work', () => {
  const of = (kinds: string[], tiling: string) => mixOf(kinds.map((plain) => ({ plain })), tiling);
  for (const tiling of ['oct', 'blocks']) {
    const cells = of(['count', 'count', 'count'], tiling);
    expect(gradeOf(3, 'mix', false, 12, false, cells)).toBe(5);
    expect(gradeOf(3, 'mix', false, 18, false, cells)).toBe(0); // grade 5 on hexagons: off the ladder here
    expect(gradeOf(3, 'holds', false, 12, false, cells)).toBe(4);
    expect(gradeOf(3, 'apart', false, 14, true, cells)).toBe(5);
    expect(gradeOf(3, 'apart', false, 15, true, cells)).toBe(0); // (the honey left with three clues: to 14 caps here)
    expect(gradeOf(3, 'mix', false, 12, false, of(['radius', 'line', 'count'], tiling))).toBe(5);
    expect(gradeOf(2, 'over', false, 10, false, of(['count', 'count'], tiling))).toBe(3); // two clues as on hexagons
  }
  expect(gradeOf(2, 'in', false, 10, false, of(['patch', 'count'], 'blocks'))).toBe(3);
  expect(gradeOf(2, 'in', false, 10, false, of(['count', 'count'], 'blocks'))).toBe(2);
  expect(gradeOf(2, 'in', false, 10, false, of(['patch', 'count'], 'oct'))).toBe(2);
  expect(gradeOf(2, 'in', false, 10, false, of(['patch', 'count'], 'hex'))).toBe(2);
});

test('no trial is on the ladder: the ladder never supposes, and what it decides is never wrong', () => {
  // (the campaign was made anew with the ladder on 2026-12-22: none of its levels needs a step beyond it; before, many
  // needed a trial, which only a solve without a scale takes)
  let stuck = 0;
  for (const l of (data as any[]).slice(0, 200)) {
    const b = parse(l), r = solve(b, { scale: 5 });
    for (const s of r.steps) { expect(s.grade).toBeLessThanOrEqual(5); expect(s.level).toBeLessThan(3); }
    for (let c = 0; c < b.n; c++) if (r.state[c] >= 0) expect(r.state[c]).toBe(b.honey[c]);
    if (!r.solved) stuck++;
  }
  expect(stuck).toBe(0);
});

test('with a scale the solver takes no step beyond it; without one it solves whatever needs no guess', () => {
  const b = parse({ w: 4, h: 1, rows: ['eheh'], marks: ['q.q.'], lines: [] });
  b.lines = [[0, 1], [1, 2], [0, 2, 3]].map((cells) => ({ cell: cells[0], dir: 's', mod: 1, cells }));
  for (const scale of [1, 2, 3]) expect(solve(b, { scale, useTotal: false }).solved).toBe(false);
  expect(solve(b, { useTotal: false }).solved).toBe(true);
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
  expect(s).toMatchObject({ level: 2, grade: 5, tech: 'holds' }); // (grade 3 with numbers on cells: these are line clues)
  expect(r.state[4]).toBe(1);
});

test('a clue covered by two others that hold just its honey: their other cells are empty (covered by two)', () => {
  // one column e h e e h e, all hidden: a line over cells 1-4 says 2; lines over 0-2 and 3-5 say 1 each, together 2:
  // all their honey lies in 1-4, so cells 0 and 5 are empty (no pair of the three says so)
  const b = parse({ w: 1, h: 6, rows: ['e', 'h', 'e', 'e', 'h', 'e'], marks: ['q', '.', 'q', 'q', '.', 'q'], lines: [] });
  b.lines = [[1, 2, 3, 4], [0, 1, 2], [3, 4, 5]].map((cells) => ({ cell: cells[0], dir: 's', mod: 1, cells }));
  const r = solve(b, { useTotal: false, maxLevel: 2 });
  const s = r.steps.find((x) => x.cells.includes(0));
  expect(s).toMatchObject({ level: 2, grade: 5, tech: 'three' }); // (grade 4 with numbers on cells)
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
