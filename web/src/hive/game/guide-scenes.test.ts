import { describe, expect, it } from 'vitest';
import { newPlay } from '../core/game.js';
import { limitsFor } from '../core/generator.js';
import { parse } from '../core/rules.js';
import { solve } from '../core/solver.js';
import { findTip, TECHS, tipVariant, VARIANTS } from '../core/tips.js';
import { STRINGS } from '../strings';
import { GUIDE, GUIDE_ALL, GUIDE_ORDER, GUIDE_RARE, GUIDE_TIER, exampleKey, examplesFor, guideCard, guideCards, guideLevel, guideSteps, taughtTechs } from './guide-scenes.js';

/** How many clues a tip of each technique lights on its boards (count: one or two), and whether it counts the honey left. */
const LIT: Record<string, [number[], boolean]> = {
  single: [[1], false], run: [[1], false], left: [[0], true], inside: [[2], false], count: [[1, 2], true], overlap: [[2], false], holds: [[3], false], three: [[3], false], deep: [[4], false],
};
const LANGS = Object.values(STRINGS) as Record<string, string>[];

describe('the strategy guide', () => {
  it('has examples for every technique a tip can name on a level made here, one per variation', () => {
    expect([...GUIDE_ORDER].sort()).toEqual(TECHS.filter((t: string) => t !== 'deep').sort());
    // and, after them, the one off the ladder: a trial, which only a legacy level marked unfair asks for
    expect(GUIDE_RARE).toEqual(['deep']);
    expect(Object.keys(GUIDE).sort()).toEqual([...GUIDE_ALL].sort());
    for (const t of TECHS) expect(guideCard(t)).toBe(t);
    for (const tech of GUIDE_ALL) expect(GUIDE[tech as keyof typeof GUIDE].map((e: { id: string }) => e.id)).toEqual(VARIANTS[tech as keyof typeof VARIANTS]);
    expect(guideCards().map((c: { tech: string }) => c.tech)).toEqual(GUIDE_ALL.flatMap((tech: string) => VARIANTS[tech as keyof typeof VARIANTS].map(() => tech)));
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
        // (a trial is off the ladder: its board solves, but not within Master's limits, which cannot make its first step)
        expect(solve(b, limitsFor(tier)).solved).toBe(tech !== 'deep');
        if (tech === 'deep') { expect(solve(b).solved).toBe(true); expect(solve(b, limitsFor(tier)).steps).toEqual([]); }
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
        const first = solve(b, { ...(tech === 'deep' ? {} : limitsFor(tier)), maxSteps: 1, reveal: false, useTotal: tip.total });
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
    const keys = new Set(['guide.title', 'guide.more1', 'guide.moreN', 'guide.how', 'guide.from', 'guide.only', 'guide.short', 'guide.rest', 'guide.replay', 'guide.any', 'guide.any.run']);
    for (const lang of LANGS) for (const k of keys) expect(lang[k], k).toBeTruthy();
    for (const c of guideCards()) { keys.add(`guide.${c.tech}.${c.id}`); for (const s of guideSteps(c.tech, c.example)) keys.add(s.key); }
    for (const lang of LANGS) expect(Object.keys(lang).filter((k) => k.startsWith('guide.') && !keys.has(k))).toEqual([]);
  });
  it('a level shows the examples of what it asks for that the player has not seen, easiest first', () => {
    const needs = [{ tech: 'inside', variant: 'same' }, { tech: 'single', variant: 'need' }, { tech: 'single', variant: 'full' }];
    const none = () => false;
    expect(examplesFor(needs, none)).toEqual([{ tech: 'single', id: 'full' }, { tech: 'single', id: 'need' }, { tech: 'inside', id: 'same' }]);
    // one seen: the others still come; a technique marked as a whole (the key written until 2026-12-22): none of it
    expect(examplesFor(needs, (k: string) => k === exampleKey('single', 'need'))).toEqual([{ tech: 'single', id: 'full' }, { tech: 'inside', id: 'same' }]);
    expect(examplesFor(needs, (k: string) => k === 'tech.single')).toEqual([{ tech: 'inside', id: 'same' }]);
    // a variation the guide has no example of is not shown (and nothing breaks)
    expect(examplesFor([{ tech: 'deep', variant: 'x' }, { tech: 'holds', variant: 'mirror' }], none)).toEqual([]);
    // a trial's example comes last, and only for a level that asks for one
    expect(examplesFor([{ tech: 'deep', variant: 'trial' }, { tech: 'single', variant: 'full' }], none)).toEqual([{ tech: 'single', id: 'full' }, { tech: 'deep', id: 'trial' }]);
  });
  it('a technique counts as taught once any of its examples was shown', () => {
    expect(taughtTechs(() => false)).toEqual([]);
    expect(taughtTechs((k: string) => k === exampleKey('three', 'knot') || k === exampleKey('single', 'full') || k === 'tech.left')).toEqual(['single', 'left', 'three']);
    expect(taughtTechs((k: string) => k === exampleKey('deep', 'trial'))).toEqual(['deep']);
    for (const lang of LANGS) { expect(lang['guide.moreN']).toContain('{n}'); for (const k of ['much.clues1', 'much.cluesN', 'much.techs1', 'much.techsN', 'much.and']) expect(lang[k], k).toBeTruthy(); }
  });
  it('every technique has its name, its line for a tip and its line in the guide in each language', () => {
    for (const lang of LANGS) {
      for (const t of TECHS) { expect(lang[`tech.${t}.name`]).toBeTruthy(); expect(lang[`tech.${t}.tip`]).toBeTruthy(); }
      for (const id of GUIDE_ALL) expect(lang[`tech.${id}.text`]).toBeTruthy();
    }
  });
});

it('a tip has a line of its own for every variation, in both languages, and a name for it (the guide\'s example)', () => {
  for (const lang of ['en', 'de'] as const) {
    const lines = new Set<string>();
    for (const [tech, variants] of Object.entries(VARIANTS)) {
      for (const v of variants) {
        const line = (STRINGS[lang] as Record<string, string>)[`tech.${tech}.tip.${v}`];
        expect(line, `${lang} ${tech}.${v}`).toBeTruthy();
        expect((STRINGS[lang] as Record<string, string>)[`guide.${tech}.${v}`], `${lang} ${tech}.${v}`).toBeTruthy();
        lines.add(line);
      }
    }
    expect(lines.size).toBe(18);
    expect((STRINGS[lang] as Record<string, string>)['tip.dead']).toBeTruthy();
  }
});

