import { describe, expect, it } from 'vitest';
import { newPlay } from '../core/game.js';
import { limitsFor } from '../core/generator.js';
import { parse } from '../core/rules.js';
import { solve } from '../core/solver.js';
import { findTip, TECHS, tipVariant, VARIANTS } from '../core/tips.js';
import { STRINGS } from '../strings';
import { GUIDE, GUIDE_ORDER, GUIDE_TIER, guideCard, guideCards, guideLevel, guideSteps, techsFor } from './guide-scenes.js';

/** How many clues a tip of each technique lights on its boards (count: one or two), and whether it counts the honey left. */
const LIT: Record<string, [number[], boolean]> = {
  single: [[1], false], run: [[1], false], left: [[0], true], inside: [[2], false], count: [[1, 2], true], overlap: [[2], false], holds: [[3], false], three: [[3], false],
};
const LANGS = Object.values(STRINGS) as Record<string, string>[];

describe('the strategy guide', () => {
  it('has examples for every technique a tip can name on a level made here, one per variation', () => {
    expect([...GUIDE_ORDER].sort()).toEqual(TECHS.filter((t: string) => t !== 'deep').sort());
    expect(Object.keys(GUIDE).sort()).toEqual([...GUIDE_ORDER].sort());
    for (const t of TECHS) expect(guideCard(t)).toBe(t === 'deep' ? null : t);
    for (const tech of GUIDE_ORDER) expect(GUIDE[tech as keyof typeof GUIDE].map((e: { id: string }) => e.id)).toEqual(VARIANTS[tech as keyof typeof VARIANTS]);
    expect(guideCards().map((c: { tech: string }) => c.tech)).toEqual(GUIDE_ORDER.flatMap((tech: string) => VARIANTS[tech as keyof typeof VARIANTS].map(() => tech)));
  });
  for (const { tech, id, tier, example } of guideCards()) {
    describe(`${tech}.${id}`, () => {
      const b = parse(guideLevel(example)), tip = findTip(b, newPlay(b).open)!;
      const steps = guideSteps(tech, example);
      it('a tip on its board is this technique in this variation, from clues the board shows, and the board solves at its tier', () => {
        expect(tip.tech).toBe(tech);
        expect(tipVariant(b, newPlay(b).open, tip)).toBe(id);
        expect(LIT[tech][0]).toContain(tip.from.length);
        expect(tip.total).toBe(LIT[tech][1]);
        // every clue lit is a line clue or an open cell's count: nothing the small board does not show
        for (const f of tip.from) if (f[0] === 'c') expect(b.open[+f.slice(1)]).toBe(1);
        expect(tier).toBeGreaterThanOrEqual(GUIDE_TIER[tech as keyof typeof GUIDE_TIER]);
        expect(solve(b, limitsFor(tier)).solved).toBe(true);
        // and no easier way in: a tier lower cannot make the first step (Easy has none below; the honey left only where
        // the tip counts it, and never on Easy)
        if (tier > 1) expect(solve(b, { ...limitsFor(tier - 1), useTotal: tip.total && tier > 2 }).steps).toEqual([]);
      });
      it('its steps speak of cells on the board, rest on the clues of the tip, and open what that step settles', () => {
        const told = steps.filter((s: { rest?: boolean }) => !s.rest);
        expect(told.length).toBeGreaterThanOrEqual(2);
        for (const s of steps) for (const c of [...s.group, ...s.open, ...s.arrows.map((a: [unknown, number]) => a[1])]) expect(c).toBeGreaterThanOrEqual(0);
        // only the tip's clues are rimmed, all of them somewhere, and the sign is lit where the tip counts the honey left
        const rimmed = new Set(told.flatMap((s: { from: string[] }) => s.from));
        expect([...rimmed].sort()).toEqual([...tip.from].sort());
        expect(told.some((s: { left: boolean }) => s.left)).toBe(tip.total);
        // an arrow starts at a clue of its step
        for (const s of told) for (const [from] of s.arrows) expect(s.from).toContain(typeof from === 'string' ? from : 'c' + from);
        // the cells the told steps open: capped at the start, opened once, and exactly what the technique's own step
        // settles from the clues in view (the solver's first step, cells it opens keeping their own clues to
        // themselves: nothing a later clue is needed for, nothing left out)
        const opened = told.flatMap((s: { open: number[] }) => s.open);
        expect(new Set(opened).size).toBe(opened.length);
        for (const c of opened) expect(b.open[c]).toBe(0);
        const first = solve(b, { ...limitsFor(tier), maxSteps: 1, reveal: false, useTotal: tip.total });
        const mine = first.steps[0].cells.filter((c: number) => first.why.has(c) && first.why.get(c).every((f: string) => f === 'total' || tip.from.includes(f)));
        expect([...opened].sort((x, y) => x - y)).toEqual([...mine].sort((x: number, y: number) => x - y));
        // with the last step, every cap is open
        expect(new Set(steps.flatMap((s: { open: number[] }) => s.open)).size).toBe([...b.open].filter((o) => !o).length);
      });
      it('its name and every step have their words in each language', () => {
        for (const lang of LANGS) {
          expect(lang[`guide.${tech}.${id}`]).toBeTruthy();
          for (const s of steps) expect(lang[s.key]).toBeTruthy();
        }
      });
    });
  }
  it('no sentence is left over from an example that is gone', () => {
    const keys = new Set(['guide.title', 'guide.fresh', 'guide.how', 'guide.from', 'guide.short', 'guide.rest', 'guide.replay', 'guide.any', 'guide.any.run']);
    for (const lang of LANGS) for (const k of keys) expect(lang[k], k).toBeTruthy();
    for (const c of guideCards()) { keys.add(`guide.${c.tech}.${c.id}`); for (const s of guideSteps(c.tech, c.example)) keys.add(s.key); }
    for (const lang of LANGS) expect(Object.keys(lang).filter((k) => k.startsWith('guide.') && !keys.has(k))).toEqual([]);
  });
  it('a difficulty met for the first time shows its techniques and those of the difficulties below, none on Easy', () => {
    expect(techsFor(1)).toEqual([]);
    expect(techsFor(2)).toEqual(['inside', 'left', 'count']);
    expect(techsFor(3)).toEqual(['inside', 'left', 'count', 'overlap', 'holds']);
    // (Master asks for no technique of its own: Expert's, harder)
    expect(techsFor(4)).toEqual(GUIDE_ORDER.filter((id: string) => id !== 'single' && id !== 'run'));
    expect(techsFor(5)).toEqual(techsFor(4));
    for (const lang of LANGS) expect(lang['guide.fresh']).toContain('{tier}');
  });
  it('every technique has its name, its line for a tip and its line in the guide in each language', () => {
    for (const lang of LANGS) {
      for (const t of TECHS) { expect(lang[`tech.${t}.name`]).toBeTruthy(); expect(lang[`tech.${t}.tip`]).toBeTruthy(); }
      for (const id of GUIDE_ORDER) expect(lang[`tech.${id}.text`]).toBeTruthy();
    }
  });
});
