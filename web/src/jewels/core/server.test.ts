import { describe, expect, it, vi } from 'vitest';
import { campaignSlots, CHAPTERS } from './campaign.js';
import { initialState, isWon, loadLevel, movesOf, play } from './engine.js';
import { DAY_TIERS, generateJewelsDaily, generateJewelsHoliday, THEMES, weekTheme } from './server.js';
import { replay } from './solver.js';

vi.setConfig({ testTimeout: 30_000 }); // a week of levels is made: seconds, on a busy computer many
type Any = any;
const wins = (def: Any) => isWon(loadLevel(def), replay(loadLevel(def), def.solution) as Any);

describe('levels the server makes', () => {
  it('a week has one theme and gets harder', () => {
    const week = [21, 22, 23, 24, 25, 26, 27].map((d) => generateJewelsDaily(`2026-12-${d}`) as Any);
    expect(week.map((l) => l.tier)).toEqual(DAY_TIERS);
    expect(new Set(week.map((l) => l.theme)).size).toBe(1);
    expect(week.every(wins)).toBe(true);
    expect(week[0].id).toBe('jdaily-2026-12-21');
  });
  it('every theme comes before one comes again', () => {
    const themes = THEMES.map((_: string, k: number) => weekTheme(new Date(Date.UTC(2024, 0, 1 + k * 7)).toISOString().slice(0, 10)));
    expect(new Set(themes).size).toBe(THEMES.length);
  });
  it('a holiday level names its days', () => {
    const l = generateJewelsHoliday('christmas', 2026, 1) as Any;
    expect(l.id.startsWith('jholiday-')).toBe(true);
    expect(wins(l)).toBe(true);
  });
});
it.each([['christmas', 2026, 14], ['easter', 2026, 20], ['newyear', 2027, 14]])('%s %i has its level %i, though its two features do not go together', (holiday, year, n) => {
  expect(wins(generateJewelsHoliday(holiday, year, n))).toBe(true);
});
it('a week of puzzles has a level each day, though most puzzles drawn are too easy', () => {
  expect(wins(generateJewelsDaily('2027-08-16'))).toBe(true);
});
it('a level is not won by its first move', () => {
  const L = loadLevel(generateJewelsDaily('2027-03-15') as Any), st = initialState(L);
  expect(movesOf(L, st).some((m) => isWon(L, (play(L, st, m) as Any).state))).toBe(false);
});
describe('the campaign', () => {
  it('has 240 slots, each feature alone before it is mixed', () => {
    const slots = campaignSlots();
    expect(slots).toHaveLength(240);
    for (const f of CHAPTERS.slice(1)) expect(slots.find((s) => s.features.includes(f))!.features).toEqual([f]);
  });
});
