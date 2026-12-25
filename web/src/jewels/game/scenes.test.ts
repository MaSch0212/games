import { expect, test } from 'vitest';
import { FEATURES } from '../core/generator.js';
import { initialState, isWon, loadLevel, play } from '../core/engine.js';
import { AURORA, THUNDER, EMBER, fuseOf, isStone, kindOf, PRISM } from '../core/cells.js';
import { STRINGS as MODE_STRINGS } from '../arcade-strings';
import { STRINGS } from '../strings';
import { HELP_FEATURES } from './features';
import { pagesOf, SCENES } from './tutorial-scenes';

const run = (id: string) => {
  const scene = SCENES[id]!, L = loadLevel({ colors: 6, goals: { points: 1e6 }, ...scene });
  let st = initialState(L);
  const results = scene.moves.map((m) => { const r = play(L, st, m); expect(r, `${id} ${JSON.stringify(m)}`).toBeTruthy(); st = r!.state; return r!; });
  return { L, results, st, start: initialState(L) };
};

test('every feature has a title, and pages with a scene and a line', () => {
  expect([...HELP_FEATURES].sort()).toEqual(['specials', ...FEATURES].sort());
  for (const f of HELP_FEATURES) for (const lang of ['en', 'de'] as const) {
    expect(STRINGS[lang]).toHaveProperty([`feat.${f}.title`]);
    for (const p of [...pagesOf(f), ...pagesOf(f, true)]) { expect(STRINGS[lang]).toHaveProperty([`page.${p}`]); expect(SCENES[p]).toBeTruthy(); }
  }
});
test('every move of every scene is allowed', () => { for (const id of Object.keys(SCENES)) run(id); });
test('what a scene tries in vain is not allowed', () => {
  const tried = Object.entries(SCENES).filter(([, s]) => s.refused);
  expect(tried.map(([id]) => id)).toEqual(['no', 'chainHeld']);
  for (const [, s] of tried) { const L = loadLevel({ colors: 6, goals: { points: 1e6 }, ...s }); expect(play(L, initialState(L), { kind: 'swap', ...s.refused! })).toBeNull(); }
});
test('a stone breaks by the lines beside it alone', () => {
  const steps = run('stone').results.flatMap((r) => r.steps);
  expect(steps.flatMap((s) => [...s.fired, ...s.made])).toEqual([]);
  expect(run('stone').st.cells.some((c: number) => isStone(c))).toBe(false);
});
test('no sentence of the help is long', () => {
  for (const all of [STRINGS, MODE_STRINGS] as Record<'en' | 'de', Record<string, string>>[]) for (const lang of ['en', 'de'] as const) for (const [key, text] of Object.entries(all[lang])) {
    if (!/^(basics|page|note|how)\.|\.(help|note|\d\.text)$/.test(key)) continue;
    for (const s of text.split(/[.!?:]\s/)) expect(s.split(' ').length, `${lang} ${key}: ${s}`).toBeLessThanOrEqual(20);
  }
});
test.each([['ember', EMBER], ['thunder', THUNDER], ['prism', PRISM], ['prismTurn', PRISM], ['aurora', AURORA]] as const)('the first move of "%s" makes one', (id, kind) => {
  expect(run(id).results[0]!.state.cells.some((c: number) => kindOf(c) === kind)).toBe(true);
});
test('the scenes show what they are about', () => {
  expect(run('cascade').results[0]!.steps.length).toBeGreaterThan(1);
  const frost = run('frost');
  expect(frost.st.frost.filter(Boolean).length).toBeLessThan(frost.start.frost.filter(Boolean).length);
  expect(run('rush').results[0]!.steps[0]!.time).toBe(1);
  expect(run('whirl').start.cells.some((c: number) => fuseOf(c))).toBe(true);
  expect(run('whirl').st.cells.some((c: number) => fuseOf(c))).toBe(false);
  expect(run('lantern').results.map((r) => r.state.lanterns)).toEqual([0, 0, 1]);
  expect(run('treasure').results.map((r) => r.steps[0]!.found.length)).toEqual([0, 1]);
  const puzzle = run('puzzle');
  expect(isWon(puzzle.L, puzzle.st)).toBe(true);
});
