import { describe, expect, it } from 'vitest';
import { newPlay } from '../core/game.js';
import { limitsFor } from '../core/generator.js';
import { parse } from '../core/rules.js';
import { solve } from '../core/solver.js';
import { findTip, TECHS } from '../core/tips.js';
import { STRINGS } from '../strings';
import { GUIDE, GUIDE_ORDER, GUIDE_TIER, guideCard, guideLevel, techsFor } from './guide-scenes.js';

/** How many clues a tip of each technique lights on its guide board, and whether it counts the honey left. */
const LIT: Record<string, [number, boolean]> = {
  single: [1, false], run: [1, false], left: [0, true], inside: [2, false], count: [1, true], overlap: [2, false], holds: [3, false], three: [3, false],
};

describe('the strategy guide', () => {
  it('has a card for every technique a tip can name on a level made here', () => {
    expect([...GUIDE_ORDER].sort()).toEqual(TECHS.filter((t: string) => t !== 'deep').sort());
    expect(Object.keys(GUIDE).sort()).toEqual([...GUIDE_ORDER].sort());
    for (const t of TECHS) expect(guideCard(t)).toBe(t === 'deep' ? null : t);
  });
  for (const id of GUIDE_ORDER) {
    it(`${id}: a tip on its board names it, lights the clues its text speaks of, and the board solves at its tier`, () => {
      const b = parse(guideLevel(id)), tip = findTip(b, newPlay(b).open)!;
      expect(tip.tech).toBe(id);
      expect([tip.from.length, tip.total]).toEqual(LIT[id]);
      // every clue lit is an open cell's count: nothing the small board does not show
      for (const f of tip.from) expect(b.open[+f.slice(1)]).toBe(1);
      const tier = GUIDE_TIER[id as keyof typeof GUIDE_TIER];
      expect(solve(b, limitsFor(tier)).solved).toBe(true);
      // and no easier way in: a tier lower cannot make the first step (Easy has none below; the honey left only where
      // the tip counts it, and never on Easy)
      if (tier > 1) expect(solve(b, { ...limitsFor(tier - 1), useTotal: tip.total && tier > 2 }).steps).toEqual([]);
    });
  }
  it('a difficulty met for the first time shows its techniques and those of the difficulties below, none on Easy', () => {
    expect(techsFor(1)).toEqual([]);
    expect(techsFor(2)).toEqual(['inside', 'left', 'count']);
    expect(techsFor(3)).toEqual(['inside', 'left', 'count', 'overlap', 'holds']);
    // (Master asks for no technique of its own: Expert's, harder)
    expect(techsFor(4)).toEqual(GUIDE_ORDER.filter((id: string) => id !== 'single' && id !== 'run'));
    expect(techsFor(5)).toEqual(techsFor(4));
    for (const lang of Object.values(STRINGS) as Record<string, string>[]) expect(lang['guide.fresh']).toContain('{tier}');
  });
  it('every technique has its name and its line for a tip in each language, every card its text', () => {
    for (const lang of Object.values(STRINGS) as Record<string, string>[]) {
      for (const t of TECHS) { expect(lang[`tech.${t}.name`]).toBeTruthy(); expect(lang[`tech.${t}.tip`]).toBeTruthy(); }
      for (const id of GUIDE_ORDER) expect(lang[`tech.${id}.text`]).toBeTruthy();
    }
  });
});
