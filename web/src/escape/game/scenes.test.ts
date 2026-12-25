import { describe, expect, it } from 'vitest';
import { compile } from '../core/board.js';
import { rate } from '../core/classify.js';
import { FEATURES } from '../core/features.js';
import { isWon, replay } from '../core/play.js';
import { STRINGS } from '../strings';
import { solve } from '../core/solver.js';
import { BASICS } from './HelpDialog';
import { movesOf, SCENES } from './scenes';

describe('the help scenes', () => {
  it('there is one, with its words in both languages, for each basic and each extra', () => {
    for (const id of [...BASICS, ...FEATURES] as string[]) expect(SCENES[id], id).toBeTruthy();
    for (const s of Object.values(STRINGS) as Record<string, string>[]) {
      for (const id of BASICS) expect(s[`tut.${id}`] && s[`tut.${id}.title`], id).toBeTruthy();
      for (const id of FEATURES as string[]) expect(s[`feat.${id}`] && s[`feat.${id}.title`], id).toBeTruthy();
    }
  });
  it.each(Object.keys(SCENES))('%s: every move is allowed, and the last one wins', (id) => {
    const s = SCENES[id]!, B = compile(s), states = replay(B, movesOf(s));
    expect(B.errors).toBeUndefined();
    expect(states).not.toBeNull();
    expect(isWon(B, states!.at(-1)!)).toBe(true);
    if ((FEATURES as string[]).includes(id)) expect(rate(B, solve(B)).features).toContain(id);
  });
  it('both languages have the same words', () => {
    expect(Object.keys(STRINGS.de).sort()).toEqual(Object.keys(STRINGS.en).sort());
  });
});
