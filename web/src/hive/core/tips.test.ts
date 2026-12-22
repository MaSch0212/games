import { expect, test } from 'vitest';
import { guess, newPlay } from './game.js';
import { clueCells, clueHolds, parse } from './rules.js';
import pack from '../dev/pack.json';
import data from '../../../../server/internal/catalog/data/hive.json';
import legacy from '../../../../server/internal/catalog/data/hive-legacy.json';
const campaign = (data as any).levels ?? data;
import { chargeTips, explain, findTip, guideVariant, techniquesOf, TIP_CELLS, TIP_MAX, tipMs, tipVariant, VARIANTS } from './tips.js';

const TIP_MS = tipMs(300);

test('a tip names the next cell to work out and the clue that settles it', () => {
  const b = parse({ w: 2, h: 1, rows: ['Eh'], marks: ['n.'], lines: [] });
  expect(findTip(b, newPlay(b).open)).toEqual({ cell: 1, honey: true, from: ['c0'], total: false, tech: 'single' });
});

test('two clues together: the tip names both', () => {
  // a b c down one column: a line from a (all three) says 1, a line from b (b and c) says 1, so a is empty
  const b = parse({ w: 1, h: 3, rows: ['e', 'h', 'e'], marks: ['n', '.', 'q'], lines: [[0, 0, 's', ''], [0, 1, 's', '']] });
  const tip = findTip(b, newPlay(b).open)!;
  expect([tip.cell, tip.honey, [...tip.from].sort(), tip.total, tip.tech]).toEqual([0, false, ['l0', 'l1'], false, 'inside']);
});

test('a tip goes on from what the player has opened; the honey total counts as a reason too', () => {
  const b = parse({ w: 3, h: 1, rows: ['Ehe'], marks: ['n.n'], lines: [] }), play = newPlay(b);
  expect(findTip(b, play.open)?.cell).toBe(1);
  guess(b, play, 1, true);
  expect(findTip(b, play.open)).toEqual({ cell: 2, honey: false, from: [], total: true, tech: 'left' });
  guess(b, play, 2, false);
  expect(findTip(b, play.open)).toBeNull();
});

test('tips charge while playing, one per charge time, at most three held', () => {
  let s = { held: 0, charge: 0 };
  s = chargeTips(s, TIP_MS - 1, TIP_MS);
  expect(s).toEqual({ held: 0, charge: TIP_MS - 1 });
  s = chargeTips(s, 2, TIP_MS);
  expect(s).toEqual({ held: 1, charge: 1 });
  s = chargeTips(s, TIP_MS * 5, TIP_MS);
  expect(s).toEqual({ held: TIP_MAX, charge: 0 }); // full: no charge kept beyond the third
  s = chargeTips({ ...s, held: 2 }, 1000, TIP_MS);
  expect(s).toEqual({ held: 2, charge: 1000 }); // one used: the next starts from nothing
});

test('a tip charges in about 60 % of the par, from 30 s to two minutes', () => {
  expect(tipMs(60)).toBe(35_000);
  expect(tipMs(20)).toBe(30_000);
  expect(tipMs(150)).toBe(90_000);
  expect(tipMs(240)).toBe(120_000);
  expect(tipMs(1200)).toBe(120_000);
  expect(TIP_MS).toBe(120_000); // (a par of five minutes: at the cap)
});

test('a tip prefers a cell whose clue leads on over a "?" that tells nothing', () => {
  // a row: ? | 0 (open) | 0 | 1 | honey. The open 0 settles both of its neighbours; the one to the right shows a 0
  // that goes on, the one to the left a "?".
  const b = parse({ w: 5, h: 1, rows: ['eEeeh'], marks: ['qnnn.'], lines: [] });
  expect(findTip(b, newPlay(b).open)?.cell).toBe(2);
  const m = parse({ w: 5, h: 1, rows: ['heeEe'], marks: ['.nnnq'], lines: [] }); // the same, mirrored
  expect(findTip(m, newPlay(m).open)?.cell).toBe(2);
});

test('a tip takes the clue that leads on, not the first one that settles a cell', () => {
  // a row: honey | 1 || honey | 2 | honey | 1 | cap. The first 1 settles its honey, and nothing follows from that. The
  // 2 settles both of its honey, and the right one completes the second 1, whose cap is then empty.
  const b = parse({ w: 8, h: 1, rows: ['hE.hEhEe'], marks: ['.n..n.nn'], lines: [] });
  expect(findTip(b, newPlay(b).open)).toEqual({ cell: 4, honey: true, from: ['c3'], total: false, tech: 'single' });
  const m = parse({ w: 8, h: 1, rows: ['eEhEh.Eh'], marks: ['nn.n..n.'], lines: [] }); // the same, mirrored
  expect(findTip(m, newPlay(m).open)?.cell).toBe(2);
});

test('with nothing that leads on, a tip takes a number that still counts caps', () => {
  // three islands, each with an open clue that settles one cell: plain honey; an empty cell whose 1 counts two caps
  // (and settles neither); a "?". Only the second tells the player something.
  const level = {
    w: 8, h: 4,
    rows: ['hE..Eeh.', '......e.', '........', 'Ee......'],
    marks: ['.n..nn..', '......q.', '........', 'nq......'],
    lines: [],
  };
  const b = parse(level);
  // (nothing follows from it: the tip says so, `dead`, and the game does not use it up)
  expect(findTip(b, newPlay(b).open)).toEqual({ cell: 3, honey: false, from: ['c2'], total: false, tech: 'single', dead: true });
});

test('a number with every cell around it open tells nothing: no better than honey', () => {
  // a row: honey | 1 || 0 | cap. The cap is empty and shows a 0 that counts no cap; the first cell found stays the tip
  const b = parse({ w: 5, h: 1, rows: ['hE.Ee'], marks: ['.n.nn'], lines: [] });
  expect(findTip(b, newPlay(b).open)?.cell).toBe(0);
});

// a column a b c: a line from a (all three) says 1, a line from b (b and c) says 1, so a is empty (two clues, one
// inside the other). Beside it an island: an open 1 and its honey, which one clue settles and nothing follows from
const beside = (markOfA: string) => parse({
  w: 4, h: 3,
  rows: ['e.hE', 'h...', 'e...'],
  marks: [markOfA + '..n', '....', 'q...'],
  lines: [[0, 0, 's', ''], [0, 1, 's', '']],
});

test('a tip passes over an easy cell that leads nowhere for a harder step that leads on', () => {
  // a shows a 1 once open, and b is its only cap: the harder step leads on, the island's honey does not
  const b = beside('n');
  const tip = findTip(b, newPlay(b).open)!;
  expect([tip.cell, tip.honey, [...tip.from].sort(), tip.total, tip.tech]).toEqual([0, false, ['l0', 'l1'], false, 'inside']);
  // not on a level that never asks for two clues together (an Easy)
  expect(findTip(b, newPlay(b).open, { top: 1 })?.cell).toBe(1);
  // and with a open, the easy steps are all there is: b from a's 1
  const play = newPlay(b);
  play.open[0] = 1;
  expect(findTip(b, play.open)).toEqual({ cell: 3, honey: true, from: ['c0'], total: false, tech: 'single' });
});

// y is honey by the 1 below it (C). The 2 beside it (A) counts y, p and q, the 2 at the top (B) counts p, q and r.
// With y marked, A has one honey left under p and q, which lie inside B's caps: r is honey (two clues). Before that A
// and B settle nothing together. Top right an island: an open 1 and its honey, which nothing follows from.
//   . p B r . d D
//   y A q . . . .
//   C . . . * * *      (*: a third island in the second test)
// (Below, apart from it all, four rows of caps: with so many left, the honey left says nothing yet.)
const enabling = (third = 'E......', thirdMarks = 'n......') => parse({
  w: 7, h: 8,
  rows: ['.hEh.hE', 'hEe....', third, '.......', 'ehehehe', 'heheheh', 'ehehehe', 'heheheh'],
  marks: ['..n...n', '.nq....', thirdMarks, '.......', 'q.q.q.q', '.q.q.q.', 'q.q.q.q', '.q.q.q.'],
  lines: [],
});

test('when no tip is followed by a single clue, the one that makes a harder step possible comes first', () => {
  const b = enabling();
  // (the island's honey is found first, and nothing follows from it)
  expect(findTip(b, newPlay(b).open, { top: 2 })).toEqual({ cell: 5, honey: true, from: ['c8'], total: false, tech: 'single' });
  // also where the level may ask for more: three clues together settle r at once, but y brings it within two
  expect(findTip(b, newPlay(b).open)?.cell).toBe(5);
  // an Easy never asks for two clues: there nothing follows from either
  expect(findTip(b, newPlay(b).open, { top: 1 })?.cell).toBe(3);
});

test('a tip that a single clue follows comes before one that only makes a harder step possible', () => {
  // the same, and bottom right a third island: an open 0, its cap (empty, a 1) and the honey that 1 then settles
  const b = enabling('E...Eeh', 'n...nn.');
  expect(findTip(b, newPlay(b).open, { top: 2 })).toEqual({ cell: 10, honey: false, from: ['c9'], total: false, tech: 'single' });
});

// X and Y are honey, each by the 1 beside it (A, B). The 2 below them (C) counts X, Y and the cap Z: only with both
// marked does it have its honey, and Z is empty. Neither X nor Y leads on alone.
//   A X . Y B
//   . . C . .      (and in the second test an island right of it: an open 1 and its honey)
//   . . Z . .
test('cells that only together lead on are one tip', () => {
  const b = parse({ w: 5, h: 3, rows: ['Eh.hE', '..E..', '..e..'], marks: ['n...n', '..n..', '..n..'], lines: [] });
  const tip = {
    cell: 1, honey: true, from: ['c0', 'c3'], total: false, tech: 'single',
    cells: [{ cell: 1, honey: true, from: ['c0'], tech: 'single' }, { cell: 2, honey: true, from: ['c3'], tech: 'single' }],
  };
  expect(findTip(b, newPlay(b).open)).toEqual(tip);
  // on an Easy too: it is all single clues
  expect(findTip(b, newPlay(b).open, { top: 1 })).toEqual(tip);
  // with one of them marked, the other leads on by itself
  const play = newPlay(b);
  play.open[1] = 1;
  expect(findTip(b, play.open)).toEqual({ cell: 2, honey: true, from: ['c3'], total: false, tech: 'single' });
});

test('a tip of several cells holds only those it takes to lead on', () => {
  const b = parse({ w: 8, h: 3, rows: ['Eh.hE.hE', '..E.....', '..e.....'], marks: ['n...n..n', '..n.....', '..n.....'], lines: [] });
  const tip = findTip(b, newPlay(b).open)!;
  expect((tip as any).cells.map((x: any) => x.cell)).toEqual([1, 2]);
  expect(tip.from).toEqual(['c0', 'c3']);
});

test('a harder step that leads nowhere either does not come first', () => {
  // a is a "?": working it out opens nothing, so the tip stays with the easiest step
  const b = beside('q');
  expect(findTip(b, newPlay(b).open)).toEqual({ cell: 1, honey: true, from: ['c2'], total: false, tech: 'single', dead: true });
});

test('a tip names only clues the player can see', () => {
  const b = parse({ w: 5, h: 1, rows: ['eEeeh'], marks: ['qnnn.'], lines: [] });
  expect(findTip(b, newPlay(b).open)?.from).toEqual(['c1']);
});

test('a tip names the patch that settles a cell', () => {
  const b = parse({ w: 1, h: 3, rows: ['h', 'h', 'e'], marks: ['.', '.', '.'], lines: [], patches: ['a', 'a', '.'] });
  expect(findTip(b, newPlay(b).open)).toEqual({ cell: 0, honey: true, from: ['p0'], total: false, tech: 'single', dead: true });
});

test('a tip nothing follows from says so, but not one that leads on, and not the last cap of a level', () => {
  // a row: cap a (honey) | 1 | cap b (empty) | 0. The 1 between the caps settles neither; the 0 settles b, and then the 1 settles a
  const b = parse({ w: 4, h: 1, rows: ['hEeE'], marks: ['.nnn'], lines: [] });
  const play = newPlay(b);
  const first = findTip(b, play.open)!;
  expect([first.cell, first.dead]).toEqual([2, undefined]); // b: the 1 then says where its honey is
  guess(b, play, 2, false);
  const second = findTip(b, play.open)!;
  expect([second.cell, second.dead]).toEqual([0, undefined]); // the last cap: nothing can follow, and nothing has to
});

// whether the clues `from` (and the honey total) alone, against what is open, leave the tip's cell only one way
function settledBy(board: any, open: Uint8Array, tip: { cell: number; from: string[]; total: boolean }) {
  const clues = tip.from.map((s) => (s[0] === 'l' ? { kind: 'line', line: board.lines[+s.slice(1)] } : s[0] === 'p' ? { kind: 'patch', cells: board.patches[+s.slice(1)].cells } : { kind: 'cell', cell: +s.slice(1) }));
  const cellsOf = (k: any) => (k.kind === 'patch' ? k.cells : clueCells(board, k));
  const all = tip.total ? [...Array(board.n).keys()] : [...new Set(clues.flatMap(cellsOf))];
  const free = all.filter((c) => !open[c]);
  if (free.length > 22) return true; // too many to try: not judged
  const ways = new Set<number>();
  for (let m = 0; m < 1 << free.length; m++) {
    const honey = Uint8Array.from(board.honey);
    free.forEach((c, i) => (honey[c] = (m >> i) & 1));
    const b2 = { ...board, honey };
    const ok = clues.every((k: any) => cellsOf(k).reduce((s: number, c: number) => s + honey[c], 0) === cellsOf(k).reduce((s: number, c: number) => s + board.honey[c], 0)
      && (k.kind === 'patch' || clueHolds(b2, k)))
      && (!tip.total || honey.reduce((s, v) => s + v, 0) === board.honey.reduce((s: number, v: number) => s + v, 0));
    if (ok) ways.add(honey[tip.cell]);
  }
  return ways.size === 1;
}

test('every tip, played through levels of the test pack (every tier and tiling) and the first campaign levels, is settled by the clues it lights', () => {
  const levels = [...(pack as any[]).filter((_, k) => k % 3 === 0), ...campaign.slice(0, 40)];
  for (const l of levels) {
    const board = parse(l), open = Uint8Array.from(newPlay(board).open);
    for (let tip = findTip(board, open); tip; tip = findTip(board, open)) {
      if (tip.from.length || tip.total) expect(settledBy(board, open, tip), `${l.id} cell ${tip.cell} from ${tip.from}`).toBe(true);
      open[tip.cell] = 1;
    }
  }
}, 30_000); // (a tip at every move: each one that leads nowhere looks up the whole ladder)

test('a mistake explained: the one clue in view that the wrong answer breaks', () => {
  // an open 1 beside the honey it counts: saying "empty" there leaves the 1 without its honey
  const b = parse({ w: 2, h: 1, rows: ['Eh'], marks: ['n.'], lines: [] });
  expect(explain(b, newPlay(b).open, 1)).toEqual({ cell: 1, honey: true, from: ['c0'], total: false, tech: 'single' });
  // with the honey open, the 1 has all it counts: "honey" on its other cap is one too many
  const c = parse({ w: 3, h: 1, rows: ['hEe'], marks: ['.n.'], lines: [] }), play = newPlay(c);
  guess(c, play, 0, true);
  expect(explain(c, play.open, 2)).toEqual({ cell: 2, honey: false, from: ['c1'], total: false, tech: 'single' });
});

test('a mistake explained: a clue on the board before the honey left, the honey left when it is all there is', () => {
  const b = parse({ w: 3, h: 1, rows: ['Ehe'], marks: ['n.n'], lines: [] }), play = newPlay(b);
  // (the honey left, 1, would say so too: the open 1 says more)
  expect(explain(b, play.open, 1)).toMatchObject({ from: ['c0'], total: false, tech: 'single' });
  guess(b, play, 1, true);
  expect(explain(b, play.open, 2)).toEqual({ cell: 2, honey: false, from: [], total: true, tech: 'left' });
});

test('a mistake explained: clues that only together settle the cell, as a tip names them', () => {
  // a b c down one column: a line from a (all three) says 1, a line from b (b and c) says 1, so a is empty
  const b = parse({ w: 1, h: 3, rows: ['e', 'h', 'e'], marks: ['n', '.', 'q'], lines: [[0, 0, 's', ''], [0, 1, 's', '']] });
  const why = explain(b, newPlay(b).open, 0);
  expect([why.honey, [...why.from].sort(), why.total, why.tech]).toEqual([false, ['l0', 'l1'], false, 'inside']);
});

test('a mistake explained: nothing, when no clue in view settles the cell yet', () => {
  // the line says one of its two caps holds honey, not which (two honey on the board: the honey left does not help)
  const b = parse({ w: 1, h: 4, rows: ['h', 'e', 'h', 'e'], marks: ['.', 'q', '.', 'q'], lines: [[0, 0, 's', '']] });
  b.lines = [{ ...b.lines[0], cells: [0, 1] }];
  for (const c of [0, 1]) expect(explain(b, newPlay(b).open, c)).toEqual({ cell: c, honey: !!b.honey[c], from: [], total: false, tech: null });
});

test('a mistake on the cell of a tip is explained by clues in view, on every level of the test pack', () => {
  for (const l of pack as any[]) {
    const b = parse(l), play = newPlay(b);
    for (let k = 0; k < 400; k++) {
      const tip = findTip(b, play.open, { top: l.tier });
      if (!tip) break;
      const why = explain(b, play.open, tip.cell);
      expect(why.tech, `${l.id} cell ${tip.cell}`).not.toBeNull();
      expect(why.honey).toBe(tip.honey);
      expect(why.from.length + (why.total ? 1 : 0), l.id).toBeGreaterThan(0);
      expect(why.from.length, l.id).toBeLessThanOrEqual(TIP_CELLS);
      // every clue named is one the player can see
      for (const f of why.from) if (f[0] === 'c') expect(play.open[+f.slice(1)], l.id).toBe(1);
      for (const x of tip.cells ?? [tip]) guess(b, play, x.cell, x.honey);
    }
  }
}, 60_000);

test('a tip\'s variation is told from the board: what its clue has found, what its cell holds, what its clues share', () => {
  // a 1 with its honey found: the cap is empty (full); a 2 with one found and one cap: honey (need)
  let b = parse({ w: 3, h: 1, rows: ['HEe'], marks: ['.nn'], lines: [] });
  let tip = findTip(b, newPlay(b).open)!;
  expect([tip.tech, tipVariant(b, newPlay(b).open, tip)]).toEqual(['single', 'full']);
  b = parse({ w: 3, h: 1, rows: ['HEh'], marks: ['.n.'], lines: [] });
  tip = findTip(b, newPlay(b).open)!;
  expect([tip.tech, tipVariant(b, newPlay(b).open, tip)]).toEqual(['single', 'need']);
  // a trial has one
  expect(tipVariant(b, newPlay(b).open, { ...tip, tech: 'deep' })).toBe('trial');
});

test('the techniques a level asks for, with their variations, in the order the solver meets them and each once', () => {
  // a 1 with its honey found empties its cap (full); a 2 with one found and one cap left needs it (need)
  const of = (rows: string[], marks: string[]) => { const b = parse({ w: 3, h: 1, rows, marks, lines: [] }); return techniquesOf(b); };
  expect(of(['HEe'], ['.nn'])).toEqual([{ tech: 'single', variant: 'full' }]);
  expect(of(['HEh'], ['.n.'])).toEqual([{ tech: 'single', variant: 'need' }]);
  // on the pack: only variations the guide knows, none twice, and a level of a higher grade asks for more than single clues
  for (const l of pack as any[]) {
    const board = parse(l);
    const of = techniquesOf(board).map((n: any) => `${n.tech}.${n.variant}`);
    expect(new Set(of).size).toBe(of.length);
    for (const k of of) { const [tech, v] = k.split('.'); expect(VARIANTS[tech as keyof typeof VARIANTS], `${l.id} ${k}`).toContain(v); }
    if (l.tier === 1) expect(of.every((k: string) => /^(single|run)\./.test(k)), `${l.id} ${of}`).toBe(true);
    if (l.tier >= 3) expect(of.some((k: string) => !/^(single|run)\./.test(k)), `${l.id} ${of}`).toBe(true);
  }
});

test('a level that needs a trial asks for it: its tip is a trial with the clues of its chain, and the level lists it', () => {
  // four clues in a chain (the guide's example): nothing on the ladder settles a cap
  const b = parse({ w: 3, h: 4, rows: ['Ehh', 'eEe', 'hEE', 'eHh'], marks: ['n..', 'nnn', '.nn', 'n..'], lines: [] });
  const tip = findTip(b, newPlay(b).open, { top: 5 })!;
  expect([tip.tech, tipVariant(b, newPlay(b).open, tip), tip.honey, tip.from.length]).toEqual(['deep', 'trial', false, 4]);
  expect(techniquesOf(b)).toContainEqual({ tech: 'deep', variant: 'trial' });
  // a level on the ladder never does
  const plain = parse({ w: 3, h: 1, rows: ['HEe'], marks: ['.nn'], lines: [] });
  expect(techniquesOf(plain).some((t: { tech: string }) => t.tech === 'deep')).toBe(false);
});


test('"One inside another" is a variation only where the counts tell; a run mark that decides it has the technique\'s own line', () => {
  const b = parse(campaign.find((l: { id: string }) => l.id === 'h1w1lkyd')), open = Uint8Array.from(b.open);
  let byRun = 0;
  for (let tip = findTip(b, open); tip; tip = findTip(b, open)) {
    for (const p of (tip as any).cells ?? [tip]) {
      if (p.tech === 'inside' && !tipVariant(b, open, p)) {
        byRun++;
        expect(p.from.some((s: string) => s[0] === 'l' ? b.lines[+s.slice(1)].mod : b.mark[+s.slice(1)] === 2 || b.mark[+s.slice(1)] === 3)).toBe(true);
      }
    }
    for (const p of (tip as any).cells ?? [tip]) open[p.cell] = 1;
  }
  expect(byRun).toBeGreaterThan(0);
});

test('a trial inside a trial names the clues to follow too (Legacy levels)', () => {
  for (const id of ['hsyn3dt', 'h6acdu', 'h1m9nuh5']) {
    const level = (legacy as any[]).find((l) => l.id === id), b = parse(level), open = Uint8Array.from(b.open);
    let trials = 0;
    for (let tip = findTip(b, open, { top: level.tier }); tip; tip = findTip(b, open, { top: level.tier })) {
      for (const p of (tip as any).cells ?? [tip]) {
        if (p.tech === 'deep') { trials++; expect(p.from.length, `${id} cap ${p.cell}`).toBeGreaterThan(0); }
      }
      for (const p of (tip as any).cells ?? [tip]) open[p.cell] = 1;
    }
    expect(trials).toBeGreaterThan(0);
  }
}, 60_000);

test('a mistake explained by a run mark still opens an example of its technique in the guide', () => {
  // level 34, honey said on cap 10 as the first move: "One inside another", told by a run mark (none of its variations)
  const b = parse(campaign.find((l: { id: string }) => l.id === 'h32tm2p')), why = explain(b, newPlay(b).open, 10)!;
  expect(why.tech).toBe('inside');
  const variant = tipVariant(b, newPlay(b).open, { cell: 10, honey: !!b.honey[10], from: why.from, tech: why.tech! });
  expect([variant, guideVariant(variant, 'inside'), guideVariant('more', 'inside'), guideVariant(null, 'nothing')]).toEqual([null, 'same', 'more', null]);
});
