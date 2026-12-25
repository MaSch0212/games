import { expect, test } from 'vitest';
import { FEATURES } from '../core/generator.js';
import { initialState, isWon, loadLevel, play } from '../core/engine.js';
import { AURORA, THUNDER, EMBER, fuseOf, kindOf, PRISM } from '../core/cells.js';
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
