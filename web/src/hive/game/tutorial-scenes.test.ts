import { describe, expect, it } from 'vitest';
import { APART, HIDDEN, PLAIN, RADIUS, TOGETHER, clueHolds, parse } from '../core/rules.js';
import { solve } from '../core/solver.js';
import { CARDS, SCENES, sceneLevel, sceneOrder, sceneSteps, tutorialSteps } from './tutorial-scenes.js';

type Level = ReturnType<typeof sceneLevel>;
/** What a beginner can do: single clues and pairs, never trial and error, and the honey total only where it is taught. */
const simply = (lv: Level, total = false) => solve(parse(lv), { maxLevel: 2, useTotal: total }).solved;
const marksTo = (lv: Level, from: string, to: string) => ({ ...lv, marks: lv.marks.map((r) => r.replaceAll(from, to)) });
/** Each scene with its feature taken away: it must not be solvable then. */
const without: Record<string, (lv: Level) => Level> = {
  radius: (lv) => marksTo(lv, 'r', '.'),
  line: (lv) => ({ ...lv, lines: [] }),
  together: (lv) => marksTo(lv, 'c', 'n'),
  apart: (lv) => marksTo(lv, 'a', 'n'),
  lineRun: (lv) => ({ ...lv, lines: lv.lines.map(([x, y, d]) => [x, y, d, ''] as [number, number, string, string]) }),
  hole: (lv) => ({ ...lv, lines: lv.lines.slice(0, 1) }),
  patch: (lv) => ({ ...lv, patches: undefined }),
};

describe('tutorial scenes', () => {
  for (const id of Object.keys(SCENES)) {
    it(`${id}: solvable from what it shows, without guessing`, () => {
      const lv = sceneLevel(id), b = parse(lv);
      expect(simply(lv, id === 'total')).toBe(true);
      for (let c = 0; c < b.n; c++) if (b.mark[c] === TOGETHER || b.mark[c] === APART) expect(clueHolds(b, { kind: 'cell', cell: c })).toBe(true);
      for (const line of b.lines) expect(clueHolds(b, { kind: 'line', line })).toBe(true);
      expect(sceneOrder(id).length).toBe([...b.open].filter((o) => !o).length);
    });
  }
  for (const id of Object.keys(without)) {
    it(`${id}: its feature makes the first move (without it, not one cell can be decided)`, () => {
      const lv = without[id](sceneLevel(id));
      expect(solve(parse(lv), { maxLevel: 2, useTotal: false }).steps).toEqual([]);
    });
  }
  it('the basics use plain counts only', () => {
    for (const id of CARDS.basics) {
      const lv = sceneLevel(id), b = parse(lv);
      expect(lv.lines).toEqual([]);
      for (let c = 0; c < b.n; c++) expect([0, PLAIN]).toContain(b.mark[c]);
    }
  });
  it('hidden: the ? hides a number that alone would have decided its neighbours, so another clue must start', () => {
    const lv = sceneLevel('hidden'), b = parse(lv), q = [...b.mark].indexOf(HIDDEN);
    expect(b.open[q]).toBe(1);
    const caps = b.rings[q].filter((c: number) => c >= 0 && !b.open[c]), honey = caps.filter((c: number) => b.honey[c]).length;
    expect(caps.length).toBeGreaterThanOrEqual(2);
    expect(honey === 0 || honey === caps.length).toBe(true);
    // shown as a plain count, it would decide its caps in the first move; hidden, the first move is elsewhere
    const plain = solve(parse(marksTo(lv, 'q', 'n')), { maxLevel: 2, useTotal: false }).steps[0].cells;
    expect(caps.every((c: number) => plain.includes(c))).toBe(true);
  });
  it('line: the clue runs diagonally and crosses a gap', () => {
    const lv = sceneLevel('line');
    expect(lv.lines[0][2]).not.toBe('s');
  });
  it('radius: the honey count is on an open honey cell', () => {
    const b = parse(sceneLevel('radius')), r = [...b.mark].indexOf(RADIUS);
    expect(b.open[r] && b.honey[r]).toBe(1);
  });
  it('basics: counts first, then a wrong guess, then the win', () => {
    expect(CARDS.basics).toEqual(['count', 'mistake', 'win']);
  });
});

describe('the Controls pages', () => {
  it('have a board each; the lighting page has a line clue and a honey count, the zoom page a big comb', async () => {
    const { CONTROLS, controlLevel } = await import('./tutorial-scenes.js');
    for (const id of CONTROLS) expect(parse(controlLevel(id)).n, id).toBeGreaterThan(0);
    const hint = parse(controlLevel('hint'));
    expect(hint.lines.length).toBeGreaterThan(0);
    expect([...hint.mark]).toContain(RADIUS);
    expect(controlLevel('view').w).toBeGreaterThanOrEqual(12);
  });
  it('have their texts for mouse and touch in every language', async () => {
    const { CONTROLS } = await import('./tutorial-scenes.js');
    const { STRINGS } = await import('../strings');
    for (const lang of Object.values(STRINGS) as Record<string, string>[])
      for (const id of CONTROLS) {
        expect(lang[`ctl.${id}.title`], id).toBeTruthy();
        expect(lang['ctl.open.both']).toBeTruthy();
        for (const k of ['ctl.open.mouse', 'ctl.said.honey', 'ctl.said.empty']) expect(lang[`${k}.swapped`], k).toBeTruthy();
        // (with a mouse the first page lists the keys instead of small print)
        for (const k of ['mouse', 'touch', 'more.touch', ...(id === 'open' ? [] : ['more.mouse'])]) expect(lang[`ctl.${id}.${k}`], `ctl.${id}.${k}`).toBeTruthy();
      }
  });
});

it('the honey-total card: nothing can be decided without the total, and with it the first move is made', () => {
  expect(CARDS.total).toEqual(['total']);
  const lv = sceneLevel('total');
  expect(solve(parse(lv), { maxLevel: 2, useTotal: false }).steps).toEqual([]);
  const steps = sceneSteps('total');
  expect(steps[0].kinds).toContain('total');
  expect(steps.slice(1).every((s) => !s.kinds.includes('total'))).toBe(true);
});

it('the patch card has its scene, with a patch', () => {
  expect(CARDS.patch).toEqual(['patch']);
  expect(sceneLevel('patch').patches).toBeDefined();
});

it('the octagon and block cards: a board of their tiling each, with an open square and an open block', () => {
  expect(CARDS.oct).toEqual(['oct']);
  expect(CARDS.blocks).toEqual(['blocks']);
  const oct = parse(sceneLevel('oct')), blocks = parse(sceneLevel('blocks'));
  expect(oct.geo.id).toBe('oct');
  expect(blocks.geo.id).toBe('blocks');
  // a square (odd x and y) shows its number
  expect(oct.pos.some(([x, y]: number[], c: number) => x % 2 === 1 && y % 2 === 1 && oct.open[c])).toBe(true);
  expect(blocks.pos.length).toBeLessThan(sceneLevel('blocks').rows.join('').replace(/\./g, '').length);
});

describe('the told steps', () => {
  for (const id of Object.values(CARDS).flat()) {
    it(`${id}: every step says something about cells of the board, and opens only what its clues settle by then`, () => {
      const b = parse(sceneLevel(id)), steps = tutorialSteps(id), open = Uint8Array.from(b.open);
      expect(steps.length).toBeGreaterThanOrEqual(2);
      for (const s of steps) {
        for (const c of [...s.group, ...s.open, ...s.arrows.map((a) => a[1])]) expect(c).toBeGreaterThanOrEqual(0);
        for (const [from] of s.arrows) expect(s.from).toContain('c' + from);
        // a wrong guess is on a cap that is still shut; what opens was shut, and is open once
        if (s.miss >= 0) expect(open[s.miss]).toBe(0);
        for (const c of s.open) expect(open[c]).toBe(0);
        if (s.open.length && !s.win) {
          const now = solve({ ...b, open }, { maxLevel: 2, maxSteps: 1, reveal: false, useTotal: s.left });
          for (const c of s.open) {
            expect(now.steps[0].cells, s.key).toContain(c);
            for (const f of now.why.get(c)!) expect([...s.from, 'total'], `${s.key}: ${f}`).toContain(f);
          }
        }
        for (const c of s.open) open[c] = 1;
        if (s.win) expect([...open].every(Boolean)).toBe(true);
      }
    });
  }
  it('have a sentence each in every language, short enough to read at a glance, and none is left over', async () => {
    const { STRINGS } = await import('../strings');
    const ids = Object.values(CARDS).flat(), keys = [...ids.flatMap((id) => tutorialSteps(id).map((s) => s.key)), ...CARDS.basics.map((id) => `scene.${id}.title`)];
    for (const lang of Object.values(STRINGS) as Record<string, string>[]) {
      for (const k of keys) { expect(lang[k], k).toBeTruthy(); expect(lang[k].length, k).toBeLessThanOrEqual(150); }
      expect(Object.keys(lang).filter((k) => k.startsWith('scene.') && !keys.includes(k))).toEqual([]);
    }
  });
});

it('the clue cards have their names and notes in every language', async () => {
  const { STRINGS } = await import('../strings');
  for (const lang of Object.values(STRINGS) as Record<string, string>[]) {
    for (const f of Object.keys(CARDS)) if (f !== 'basics') expect(lang[`feat.${f}.title`], f).toBeTruthy();
    for (const n of ['lightIt.touch', 'lightIt.mouse', 'sides', 'apart', 'lineSides', 'oct', 'blocks']) expect(lang[`note.${n}`], n).toBeTruthy();
  }
});
