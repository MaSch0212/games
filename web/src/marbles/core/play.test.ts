import { expect, test } from 'vitest';
import { compile, readCover, readLane, writeCover, writeLane } from './board.js';
import { apply, catCell, cellOf, colorOf, happened, isOver, isWon, load, openable, replay, resultOf, start, taps } from './play.js';
import type { Layout } from './types';

const lv = (l: Partial<Layout>): Layout => ({ rows: ['1'], parts: [], covers: [], lanes: ['111'], room: 14, ...l });
const errs = (l: Partial<Layout>) => (compile(lv(l)) as { errors?: string[] }).errors;
const board = (l: Partial<Layout>) => { const B = compile(lv(l)); expect(B.errors).toBeUndefined(); return B; };
const cells = (B: ReturnType<typeof compile>, S: ReturnType<typeof start>) => openable(B, S).map((o) => o.cell).sort((a, b) => a - b);
/** Opens the box in cell c. */
const tap = (B: ReturnType<typeof compile>, S: ReturnType<typeof start>, c: number, ev?: ReturnType<typeof happened>) => { const o = openable(B, S).find((x) => x.cell === c); expect(o, `cell ${c}`).toBeDefined(); return apply(B, S, o!.box, ev ?? null); };

test('a box in the last row is free, one behind it when that is gone, and one beside an empty way', () => {
  const B = board({ rows: ['12', '34'], lanes: ['111222333444'] });
  let S = start(B);
  expect(cells(B, S)).toEqual([2, 3]);
  S = tap(B, S, 3);
  expect(cells(B, S)).toEqual([1, 2]);
  S = tap(B, S, 1);
  expect(cells(B, S)).toEqual([0, 2]); // (0 by the way beside it)
});

test('trays take their colour from the front of their lane, what fits nowhere stays on the belt', () => {
  const B = board({ rows: ['12'], lanes: ['1122', '12'] });
  let S = tap(B, start(B), 1);
  expect([load(B, S), S.peak]).toEqual([3, 3]);
  S = tap(B, S, 0);
  expect([load(B, S), isWon(B, S), resultOf(S)]).toEqual([0, true, 9]);
});

test('too many marbles for the belt lose', () => {
  const B = board({ rows: ['12'], lanes: ['111222'], room: 2 });
  expect(isOver(B, tap(B, start(B), 1))).toBe(true);
  expect(replay(B, [1, 0])).toBeNull();
  expect(isWon(B, replay(B, [0, 1])!)).toBe(true);
});

test('a mystery box is a box; an arrow asks for its own side', () => {
  const B = board({ rows: ['1A2'], parts: ['A3?>'], lanes: ['111222333'] });
  let S = start(B);
  expect(cells(B, S)).toEqual([0, 2]);
  S = tap(B, S, 0);
  expect(cells(B, S)).toEqual([2]);
  expect(cells(B, tap(B, S, 2))).toEqual([1]);
});

test('a dispenser gives the next box when its cell is empty, a turntable to all sides', () => {
  let B = board({ rows: ['A', '1'], parts: ['AFv:23'.replace(':', '')], lanes: ['111222333'] });
  const ev = happened();
  const S = tap(B, start(B), 1, ev);
  expect(ev.given).toEqual([{ box: 1, from: 0, cell: 1 }]);
  expect(isWon(B, tap(B, tap(B, S, 1), 1))).toBe(true);
  B = board({ rows: ['.A.', '...'], parts: ['AF+123'], lanes: ['111222333'] });
  expect(cells(B, start(B))).toEqual([0, 2, 4]);
});

test('tied boxes open together once one of them is free', () => {
  const B = board({ rows: ['A', 'B', '3'], parts: ['A1=B', 'B2=A'], lanes: ['111222333'] });
  const S = tap(B, start(B), 2);
  expect(cells(B, S)).toEqual([0, 1]);
  expect(taps(B, S)).toEqual([0]);
  expect(isWon(B, apply(B, S, 1))).toBe(true);
});

test('a plate waits for its trays, a chain for its key, a bolt for the cell beyond it', () => {
  let B = board({ rows: ['12'], covers: ['p0011:3'], lanes: ['222111'] });
  expect(cells(B, start(B))).toEqual([1]);
  expect(cells(B, tap(B, start(B), 1))).toEqual([0]);
  B = board({ rows: ['1A3'], parts: ['A2k1'], covers: ['l0011:1'], lanes: ['222111333'] });
  expect(cells(B, tap(B, start(B), 2))).toEqual([1]);
  expect(cells(B, tap(B, start(B), 1))).toEqual([0, 2]);
  B = board({ rows: ['123'], covers: ['b0021:>'], lanes: ['222111333'] });
  expect(cells(B, start(B))).toEqual([2]);
  expect(cells(B, tap(B, start(B), 2))).toEqual([0, 1]);
});

test('a crate and glass break by the boxes opened beside them', () => {
  const B = board({ rows: ['212', '313'], covers: ['c1011:2'], lanes: ['222111333', '222111333'] });
  let S = start(B);
  expect(cells(B, S)).toEqual([3, 4, 5]);
  S = tap(B, tap(B, S, 4), 3);
  expect(cells(B, S)).toEqual([0, 5]); // (one of two so far: the corner does not touch it)
  expect(cells(B, tap(B, S, 0))).toEqual([1, 5]);
});

test('a doubler: twice the marbles for the boxes above it', () => {
  const B = board({ rows: ['12', '=='], lanes: ['111111222222'] });
  expect(load(B, tap(B, start(B), 1))).toBe(6);
  expect(errs({ rows: ['12', '=='], lanes: ['111222'] })).toEqual(['trays']);
});

test('a doubler is as wide as its cells: one, or the whole row', () => {
  const B = board({ rows: ['123', '#=#'], lanes: ['111222222333'] });
  expect([...B.times.slice(0, 3)]).toEqual([1, 2, 1]);
  expect(cells(B, start(B))).toEqual([1]);
  const C = board({ rows: ['123', '==='], lanes: ['111111222222333333'] });
  expect(cells(C, start(C))).toEqual([0, 1, 2]);
});

test('a doubler counts for every box above it, however high and past walls, and is a way for them', () => {
  const B = board({ rows: ['1.', '2.', '=='], lanes: ['222222111111'] });
  let S = start(B);
  expect(cells(B, S)).toEqual([0, 2]); // (the empty cells beside them lead through it, too)
  const C = board({ rows: ['1#', '2#', '=='], lanes: ['222222111111'] });
  S = start(C);
  expect(cells(C, S)).toEqual([2]);
  S = tap(C, S, 2);
  expect(cells(C, S)).toEqual([0]); // (it does not stay shut)
  expect(isWon(C, tap(C, S, 0))).toBe(true);
  expect(board({ rows: ['12', '#.', '=='], lanes: ['111111222222'] }).times[0]).toBe(2);
  // not what stands beside it; and two of them make four
  expect(board({ rows: ['1#3', '==2'], lanes: ['111111222333'] }).times[2]).toBe(1);
  expect(board({ rows: ['1#', '==', '=='], lanes: ['111111111111'] }).times[0]).toBe(4);
});

test('a doubler with something in its way below lets nothing through', () => {
  const B = board({ rows: ['1#', '==', '23'], lanes: ['222333111111'] });
  expect(cells(B, start(B))).toEqual([4, 5]);
  expect(cells(B, tap(B, start(B), 4))).toEqual([0, 5]);
});

test('no chameleon and no big box above a doubler, and a turntable keeps off', () => {
  expect(errs({ rows: ['AB', '11', '=='], parts: ['A1~', 'B2~'], lanes: ['1'] })).toEqual(['swap']);
  expect(errs({ rows: ['1-', '22', '=='], lanes: ['1'] })).toEqual(['big']);
  const B = board({ rows: ['.G', '..', '=='].map((r) => r + '.'), parts: ['GF+123'], lanes: ['111222333'] });
  expect(B.near[1]!.map((o) => o >= 0 && start(B).a[B.cells + o]! > 1)).toEqual([false, true, false, false]);
});

test('a level from before, whose trays fit only the old rule, is played by it: the box right above counts twice, one higher does not', () => {
  const old = { rows: ['1.', '2.', '=='], lanes: ['222222111'] }, B = board(old);
  expect([B.legacy, B.times[0], B.times[2]]).toEqual([true, 1, 2]);
  expect(cells(B, start(B))).toEqual([2]);
  expect((compile(lv(old), { now: true }) as { errors?: string[] }).errors).toEqual(['trays']);
  expect(board({ rows: ['12', '=='], lanes: ['111111222222'] }).legacy).toBe(false);
});

test('a silver key opens the first lock that comes to the front, whenever it was found', () => {
  const B = board({ rows: ['A2'], parts: ['A1ks'], lanes: ['222!111'] }), S = tap(B, start(B), 0);
  expect(load(B, S)).toBe(3);
  expect(load(B, tap(B, S, 1))).toBe(0);
  expect(errs({ rows: ['1'], lanes: ['!111'] })).toEqual(['locks']);
});

test('coupled trays take marbles only when both are at the front', () => {
  const B = board({ rows: ['12'], lanes: ['1a22', '112a'] });
  expect(load(B, tap(B, start(B), 0))).toBe(0); // (the 1s of lane two first, then the couple is at the front)
  expect(errs({ rows: ['12'], lanes: ['1a22', '1', '12a'] })).toEqual(['coupled']);
});

test('a chest throws its boxes onto the nearest empty cells once there are enough', () => {
  const B = board({ rows: ['#A#', '123'], parts: ['AF!45'], lanes: ['111222333', '444555'] });
  let S = tap(B, start(B), 3);
  expect(cells(B, S)).toEqual([4, 5]); // (not beside it)
  S = tap(B, S, 4);
  expect(S.a.slice(B.cells, B.cells + 6).filter((v) => v > 1).length).toBe(3);
  expect(cellOf(B, S, 4)).toBeGreaterThan(2);
});

test('a double floor brings the next boxes when all of its cells are empty; a geode bursts by itself', () => {
  let B = board({ rows: ['12'], covers: ['s0021:34'], lanes: ['111222333444'] });
  const S = tap(B, start(B), 0);
  expect(cells(B, S)).toEqual([1]);
  expect(cells(B, tap(B, S, 1))).toEqual([0, 1]);
  B = board({ rows: ['A', '2'], parts: ['A1*'], lanes: ['111222'] });
  const ev = happened();
  expect(isWon(B, tap(B, start(B), 1, ev))).toBe(true);
  expect(ev.burst).toEqual([0]);
});

test('what is no level is said', () => {
  expect(errs({ rows: ['12', '1'] })).toEqual(['size']);
  expect(errs({ rows: ['A'] })).toContain('parts');
  expect(errs({ covers: ['l0011:1'] })).toEqual(['keys']);
  expect(errs({ covers: ['p0021:1'] })).toEqual(['covers']);
  expect(errs({ lanes: ['11'] })).toEqual(['trays']);
  expect(errs({ rows: ['.'], lanes: ['1'] })).toContain('none');
});

test('a gate turns with every tap, and opens by itself when nothing else can be opened', () => {
  const B = board({ rows: ['123'], covers: ['d0011:x'], lanes: ['111222333'] });
  let S = start(B);
  expect(cells(B, S)).toEqual([1, 2]);
  S = tap(B, S, 1);
  expect(cells(B, S)).toEqual([0, 2]);
  const ev = happened(), T = tap(B, S, 2, ev); // it shuts, and only the box under it is left
  expect([ev.turned, cells(B, T)]).toEqual([[0, 0], [0]]);
  expect(cells(B, start(board({ rows: ['1'], covers: ['d0011:x'] })))).toEqual([0]);
  // shut it also stops what comes from behind it
  const C = board({ rows: ['1.', '#.'], covers: ['d1111:x'], lanes: ['111'] });
  expect(cells(C, start(C))).toEqual([0]);
});

test('chameleons hand their colours on after every tap, and the trays still fit', () => {
  const B = board({ rows: ['ABC4'], parts: ['A1~', 'B2~', 'C3~'], lanes: ['444333222111'] });
  let S = start(B);
  const look = () => [0, 1, 2].map((b) => colorOf(B, S, b));
  S = tap(B, S, 3);
  expect(look()).toEqual([3, 1, 2]);
  const ev = happened();
  S = tap(B, S, 0, ev);
  expect([ev.opened[0]!.color, ev.changed, look()]).toEqual([3, [1, 2], [0, 2, 1]]);
  S = tap(B, S, 1);
  expect(look()).toEqual([0, 0, 1]);
  S = tap(B, S, 2);
  expect([isWon(B, S), load(B, S)]).toEqual([true, 0]);
  expect(errs({ rows: ['A'], parts: ['A1~'] })).toEqual(['swap']);
  expect(errs({ rows: ['AB', '=='], parts: ['A1~', 'B2~'], lanes: ['111111222222'] })).toEqual(['swap']);
});

test('a big box has eighteen marbles, is free with one half, and leaves both its places', () => {
  const B = board({ rows: ['1-', '#2', '#3'], lanes: ['333222111111'] });
  let S = start(B);
  expect(cells(B, S)).toEqual([5]);
  S = tap(B, tap(B, S, 5), 3);
  expect(cells(B, S)).toEqual([0]);
  const ev = happened();
  S = tap(B, S, 0, ev);
  expect([ev.opened[0]!.sets, isWon(B, S), S.a[B.cells + 1]]).toEqual([6, true, 0]);
  expect(cells(board({ rows: ['1', '|'], lanes: ['111111'] }), start(board({ rows: ['1', '|'], lanes: ['111111'] })))).toEqual([0]);
  for (const rows of [['-1'], ['1--'], ['|']]) expect(errs({ rows, lanes: ['111111'] })).toContain('big');
  expect(errs({ rows: ['1-'], covers: ['c0011:1'], lanes: ['111111'] })).toEqual(['big']);
});

test('a mixed box pours three marbles of each of its colours', () => {
  const B = board({ rows: ['A4'], parts: ['A1+23'], lanes: ['144', '24', '3'] });
  const ev = happened(), S = tap(B, start(B), 0, ev);
  expect([ev.opened[0]!.pours, load(B, S)]).toEqual([[[1, 1], [2, 1], [3, 1]], 0]);
  expect(isWon(B, tap(B, S, 1))).toBe(true);
  for (const part of ['A1+22', 'A1+12', 'A1+23*', 'A1+23~']) expect(errs({ rows: ['A4'], parts: [part], lanes: ['144', '24', '3'] }), part).toContain('mixed');
  expect(errs({ rows: ['A4'], parts: ['A1+23'], lanes: ['144411'] })).toEqual(['trays']);
});

test('moons lie on the belt until all of them are there, then all go at once', () => {
  const B = board({ rows: ['A2B'], parts: ['A1o', 'B3o'], lanes: ['11222', '33'] });
  let S = tap(B, start(B), 0);
  expect(load(B, S)).toBe(1);
  S = tap(B, S, 1);
  expect(load(B, S)).toBe(1);
  const ev = happened();
  S = tap(B, S, 2, ev);
  expect([ev.collected, load(B, S), isWon(B, S)]).toEqual([2, 0, true]);
  expect(errs({ rows: ['A'], parts: ['A1o'], lanes: ['11'] })).toEqual(['moon']);
  // through a doubler they count twice, too
  const D = board({ rows: ['AB', '=='], parts: ['A1o', 'B2o'], lanes: ['1111', '2222'] });
  expect(load(D, tap(D, start(D), 0))).toBe(2);
  expect(load(D, tap(D, tap(D, start(D), 0), 1))).toBe(0);
});

test('a roller is wound up from its far end by every box opened beside what is left of it', () => {
  const B = board({ rows: ['123', '456', '...'], covers: ['r0031:<'], lanes: ['444555666', '111222333'] });
  let S = start(B);
  expect(cells(B, S)).toEqual([3, 4, 5]);
  const ev = happened();
  S = tap(B, S, 5, ev); // below its far end
  expect([ev.rolled, S.a[B.cov], cells(B, S)]).toEqual([[0], 2, [2, 3, 4]]);
  S = tap(B, S, 2); // what came free is beside the rest of it
  expect([S.a[B.cov], cells(B, S)]).toEqual([1, [1, 3, 4]]);
  S = tap(B, S, 4); // (below a cell that is free already)
  expect(S.a[B.cov]).toBe(1);
  S = tap(B, S, 3);
  expect([S.a[B.cov], cells(B, S)]).toEqual([0, [0, 1]]);
  expect(errs({ rows: ['11', '11'], covers: ['r0022:>'], lanes: ['111111111111'] })).toEqual(['covers']);
});

test('wool keeps trays shut until the box with its ball was opened', () => {
  const B = board({ rows: ['1A'], parts: ['A2ka'], lanes: ['A1A11', '222'] });
  const S = tap(B, start(B), 0);
  expect(load(B, S)).toBe(3);
  const ev = happened();
  expect(load(B, tap(B, S, 1, ev))).toBe(0);
  expect(ev.unwound).toEqual([1]);
  expect(load(B, tap(B, start(B), 1))).toBe(0);
  expect(errs({ rows: ['A'], parts: ['A1ka'], lanes: ['111'] })).toEqual(['wool']);
  expect(errs({ rows: ['A'], parts: ['A1ka'], lanes: ['A1B11'] })).toEqual(['wool']);
});

test('a frozen tray at the front thaws after two trays filled beside it, or when nothing is left there', () => {
  const B = board({ rows: ['123'], lanes: ['*133', '222', '113'] });
  let S = tap(B, start(B), 0);
  expect([load(B, S), S.a[B.open]]).toEqual([1, 0]); // (the lane after the next does not count)
  const ev = happened();
  S = tap(B, S, 1, ev);
  expect([load(B, S), ev.iced]).toEqual([0, [{ lane: 0, tray: 0, beside: [0, 1] }, { lane: 0, tray: 0, beside: [0, 2] }]]);
  expect(isWon(B, tap(B, S, 2))).toBe(true);
  const alone = board({ rows: ['1'], lanes: ['*111'] });
  expect(load(alone, tap(alone, start(alone), 0))).toBe(0);
  // two that wait for each other let go once every box is open
  const both = board({ rows: ['12'], lanes: ['*111', '*222'] });
  expect(load(both, tap(both, tap(both, start(both), 0), 1))).toBe(0);
});

test('a tray for two colours takes each when it comes, and goes when both are there', () => {
  const B = board({ rows: ['12'], lanes: ['1/2', '1122'] });
  let S = tap(B, start(B), 1);
  expect([load(B, S), S.a[B.pos], S.a[B.open]]).toEqual([2, 0, 4]);
  S = tap(B, S, 0);
  expect([load(B, S), S.a[B.pos]]).toEqual([0, 1]);
  expect(errs({ rows: ['1'], lanes: ['1/111'] })).toEqual(['lanes']);
  const text = ['?1/2a', '*3', 'A4B5C6/7b', '!8'];
  expect(text.map((l) => writeLane(readLane(l)!))).toEqual(text);
});

test('a cat keeps the box it sleeps on shut, and goes a step of its trail with every tap, there and back', () => {
  const B = board({ rows: ['1234'], covers: ['n0011:>>'], lanes: ['111222333444'] });
  let S = start(B);
  expect([catCell(B, S), cells(B, S)]).toEqual([0, [1, 2, 3]]);
  const ev = happened();
  S = tap(B, S, 3, ev);
  expect([ev.walked, cells(B, S)]).toEqual([[{ from: 0, to: 1 }], [0, 2]]);
  S = tap(B, S, 0);
  expect([catCell(B, S), cells(B, S)]).toEqual([2, [1]]);
  S = tap(B, S, 1); // it turned round; an empty cell is as good to it
  expect([catCell(B, S), cells(B, S)]).toEqual([1, [2]]);
  expect(isWon(B, tap(B, S, 2))).toBe(true);
});
test('nobody is stuck under a cat: it goes on when only its box is left', () => {
  const B = board({ rows: ['12'], covers: ['n0011:>'], lanes: ['111222'] });
  const ev = happened();
  let S = tap(B, start(B), 1, ev); // (it comes to the empty cell)
  expect([ev.walked.length, cells(B, S)]).toEqual([1, [0]]);
  const long = board({ rows: ['123'], covers: ['n0011:>>'], lanes: ['111222333'] }), two = happened();
  S = tap(long, tap(long, start(long), 1), 0, two); // to the third cell, where the last box is, and on
  expect([two.walked.map((w) => w.to), cells(long, S)]).toEqual([[2, 1], [2]]);
  // a geode under it waits as well
  const G = board({ rows: ['A2.'], parts: ['A1*'], covers: ['n0011:>>'], lanes: ['111222'] });
  expect([cells(G, start(G)), isWon(G, tap(G, start(G), 1))]).toEqual([[1], true]);
  // marbles roll past it
  expect(cells(board({ rows: ['1', '.'], covers: ['n0111:^'], lanes: ['111'] }), start(board({ rows: ['1', '.'], covers: ['n0111:^'], lanes: ['111'] })))).toEqual([0]);
});
test('a cat needs a trail over empty cells and boxes of their own', () => {
  const bad = (rows: string[], covers: string[], parts: string[] = []) => errs({ rows, covers, parts, lanes: ['111'] });
  expect(bad(['11'], ['n0011:<'])).toEqual(['cat']);
  expect(bad(['11'], ['n0011:><'])).toEqual(['cat']);
  expect(bad(['1#'], ['n0011:>'])).toEqual(['cat']);
  expect(bad(['1-1'], ['n2011:<'])).toEqual(['cat']);
  expect(bad(['AB1'], ['n2011:<'], ['A1=B', 'B1=A'])).toContain('cat');
  expect(bad(['11', '11'], ['n0011:>', 'n0111:>'])).toEqual(['cat']);
  expect(bad(['11'], ['n0021:>'])).toEqual(['covers']);
  expect(bad(['11'], ['n0011:>', 'p1011:3'])).toEqual(['covers']);
  expect(writeCover(readCover('n2111:<<v^')!)).toBe('n2111:<<v^');
});

test('a parcel asks for boxes of its colour, wherever they stand', () => {
  const B = board({ rows: ['12343'], covers: ['k0011:32'], lanes: ['111222333333444'] });
  let S = tap(B, start(B), 1);
  expect([S.a[B.cov], cells(B, S).includes(0)]).toEqual([2, false]);
  S = tap(B, S, 2);
  expect(S.a[B.cov]).toBe(1);
  S = tap(B, S, 4);
  expect([S.a[B.cov], cells(B, S).includes(0)]).toEqual([0, true]);
});
