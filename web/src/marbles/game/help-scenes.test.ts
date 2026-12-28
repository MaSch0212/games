// The help's boards: every step does what its sentence says, and an extra's board has that extra.
import { describe, expect, it } from 'vitest';
import { compile } from '../core/board.js';
import { FEATURES, featuresOf } from '../core/features.js';
import { allowed, apply, catCell, colorOf, isOver, isWon, load, openable, start } from '../core/play.js';
import { solve } from '../core/solver.js';
import type { State } from '../core/types';
import { STRINGS } from '../strings';
import { BASICS, type Cell, GUIDE, SCENES, START } from './help-scenes';

const board = (id: string) => { const B = compile(SCENES[id]!.level); expect(B.errors, id).toBeUndefined(); return B; };
const boxAt = (B: ReturnType<typeof board>, S: State, [x, y]: Cell) => S.a[B.cells + y * B.W + x]! - 2;
/** The positions before each step and after the last. */
function through(id: string) {
  const B = board(id), all = [start(B)];
  for (const s of SCENES[id]!.steps) { let S = all.at(-1)!; for (const c of s.open ?? []) { const b = boxAt(B, S, c); expect(allowed(B, S, b), `${id}: ${c}`).toBe(true); S = apply(B, S, b); expect(isOver(B, S), id).toBe(false); } all.push(S); }
  return { B, all };
}
const belt = (id: string) => { const { B, all } = through(id); return all.map((S) => load(B, S) * 3); };

describe('the help', () => {
  it('has a scene for every extra, and that extra alone; the basics and the guide have none', () => {
    for (const f of FEATURES as string[]) expect(featuresOf(board(f)), f).toEqual([f]);
    for (const id of [...BASICS, ...GUIDE]) expect(featuresOf(board(id)), id).toEqual([]);
    expect(Object.keys(SCENES).sort()).toEqual([...BASICS, ...GUIDE, ...FEATURES].sort());
    expect(START.every((id) => BASICS.includes(id))).toBe(true);
  });
  it('says something in every step, in both languages, and nothing more', () => {
    for (const lang of [STRINGS.en, STRINGS.de] as Record<string, string>[]) {
      const said = Object.keys(lang).filter((k) => /^scene\.\w+\.\d$/.test(k)).sort();
      expect(said).toEqual(Object.entries(SCENES).flatMap(([id, s]) => s.steps.map((_, i) => `scene.${id}.${i + 1}`)).sort());
      for (const id of [...BASICS, ...GUIDE]) expect(lang[`scene.${id}.title`], id).toBeTruthy();
    }
  });
  it('opens only what can be opened, ends where it says so, and can always be won', () => {
    for (const [id, s] of Object.entries(SCENES)) {
      const { B, all } = through(id);
      s.steps.forEach((step, i) => {
        expect(!!step.end, `${id} ${i + 1}`).toBe(isWon(B, all[i + 1]!) && !isWon(B, all[i]!));
        if (step.miss) expect(allowed(B, all[i]!, boxAt(B, all[i]!, step.miss)), id).toBe(false);
      });
      expect(solve(B, all.at(-1), { beam: 200, ms: 2000 }).status, id).toBe('solved');
    }
  });
  it('shows the belt as the sentences count it', () => {
    expect(belt('open')).toEqual([0, 0, 0, 0]);
    expect(belt('wait')).toEqual([0, 0, 9, 0]);
    expect(belt('stars')).toEqual([0, 0, 9, 0, 0, 0]);
    expect(belt('full')).toEqual([0, 0, 0, 0, 0]);
    expect(belt('front')).toEqual([0, 0, 0, 0, 0]);
    expect(belt('behind')).toEqual([0, 0, 0, 0, 0]);
    expect(belt('count')).toEqual([0, 0, 9, 9, 3]);
  });
  it('shows wrong ways that are wrong', () => {
    const after = (id: string) => { const { B, all } = through(id), i = SCENES[id]!.steps.findIndex((s) => s.wrong); let S = all[i]!; for (const c of SCENES[id]!.steps[i]!.wrong!) S = apply(B, S, boxAt(B, S, c)); return { over: isOver(B, S), left: load(B, S) * 3 }; };
    expect(after('full')).toEqual({ over: true, left: 18 });
    expect(after('count')).toEqual({ over: true, left: 18 });
    expect(after('behind')).toEqual({ over: false, left: 6 });
  });
  it('the extras do what is said of them', () => {
    const at = (id: string, k: number) => { const { B, all } = through(id); return { B, S: all[k]!, free: openable(B, all[k]!).map((o) => o.cell), load: load(B, all[k]!) }; };
    expect(at('free', 2).free).not.toContain(0);
    expect(at('free', 3).free).toContain(0);
    const covers = (id: string, k: number) => { const { B, S } = at(id, k); return B.covers.map((_, i) => S.a[B.cov + i]); };
    expect([covers('plate', 2), covers('plate', 3)]).toEqual([[3], [0]]);
    expect([covers('crate', 3), covers('crate', 4)]).toEqual([[1], [0]]);
    expect([covers('glass', 2), covers('glass', 3)]).toEqual([[1], [0]]);
    expect([covers('chain', 3), covers('bolt', 3)]).toEqual([[0], [0]]);
    expect([covers('stack', 2), covers('stack', 3)]).toEqual([[1], [0]]);
    expect([1, 2, 3, 4].map((k) => covers('gate', k)[0])).toEqual([1, 0, 1, 0]);
    expect([covers('parcel', 3), covers('parcel', 4)]).toEqual([[1], [0]]);
    expect([2, 3].map((k) => { const { B, S } = at('chameleon', k); return [colorOf(B, S, 0), colorOf(B, S, 1)]; })).toEqual([[2, 1], [2, 0]]);
    expect([2, 3, 4].map((k) => covers('roller', k)[0])).toEqual([2, 1, 0]);
    expect([at('roller', 2).free, at('roller', 3).free, at('roller', 4).free]).toEqual([[2], [1], [0]]);
    expect([0, 3, 4].map((k) => at('cat', k)).map(({ B, S, free }) => [catCell(B, S), free])).toEqual([[0, [1, 2]], [1, [0]], [2, [1]]]);
    expect([at('moon', 2).load, at('moon', 3).load, at('mixed', 3).load]).toEqual([1, 0, 0]);
    expect([3, 4].map((k) => at('icy', k)).map(({ B, S }) => S.a[B.open + 1]! >> 3)).toEqual([1, 2]);
    expect([at('wool', 0).S, at('wool', 3).S].map((S) => S.a[board('wool').keys])).toEqual([0, 8]);
    const duo = at('duo', 2);
    expect([duo.S.a[duo.B.pos], duo.S.a[duo.B.open], duo.load]).toEqual([0, 2, 0]);
    const gone = (id: string, k: number) => { const { B, S } = at(id, k); return S.a[B.count]; };
    expect([gone('tube', 3), gone('coupled', 3), gone('geode', 2), gone('big', 3)]).toEqual([6, 3, 6, 9]);
  });
});
