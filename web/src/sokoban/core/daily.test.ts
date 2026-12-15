import { expect, test } from 'vitest';
import { addDays, dailyPlan, generateDaily, themeFeatures, weekTheme } from './daily.js';
import { configFor, FEATURES } from './endless-gen.js';

test('Sunday is the big room of the week: an xlarge room with 5 boxes', () => {
  // 2026-12-07 is a Monday
  expect(dailyPlan('2026-12-07')).toMatchObject({ difficulty: 'hard', size: 'medium', boxes: undefined });
  expect(dailyPlan('2026-12-12')).toMatchObject({ difficulty: 'expert', size: 'medium', boxes: undefined });
  expect(dailyPlan('2026-12-13')).toMatchObject({ difficulty: 'expert', size: 'xlarge', boxes: 5 });
});

test('a fixed number of boxes is kept, whatever the room size draws', () => {
  for (let seed = 1; seed <= 50; seed++) {
    let s = seed;
    const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    expect(configFor(rng, { size: 'xlarge', feats: ['color'], w: undefined, h: undefined, boxes: 5 }, 4).boxes).toBe(5);
    expect(configFor(rng, { size: 'xlarge', feats: [], w: undefined, h: undefined, boxes: 5 }, 4).boxes).toBe(5);
  }
});

test('a theme is 0 to 3 features, all of them new for 4 weeks', () => {
  const counts = [0, 0, 0, 0];
  const seen: string[][] = [];
  for (let w = 0; w < 300; w++) {
    const theme = weekTheme(addDays('2026-01-05', 7 * w)); // Mondays
    const feats = theme === 'plain' ? [] : theme.split('+');
    expect(new Set(feats).size).toBe(feats.length);
    for (const f of feats) expect(FEATURES.filter((x) => x !== 'exit')).toContain(f);
    // in a fixed order, so a combination always has the same name
    expect([...feats].sort((a, b) => FEATURES.indexOf(a) - FEATURES.indexOf(b))).toEqual(feats);
    for (const before of seen.slice(-4)) {
      for (const f of feats) expect(before).not.toContain(f);
      if (!feats.length) expect(before).not.toEqual([]);
    }
    seen.push(feats);
    counts[feats.length]++;
  }
  expect(counts.every((n) => n >= 10)).toBe(true); // 300 weeks: about 19 plain, 117, 98 and 66
});

test('the features that waited longest come first: none waits much longer than the others', () => {
  const last = new Map<string, number>();
  let longest = 0;
  for (let w = 0; w < 300; w++) {
    for (const f of themeFeatures(weekTheme(addDays('2026-01-05', 7 * w)))) {
      if (last.has(f)) longest = Math.max(longest, w - last.get(f)!);
      last.set(f, w);
    }
  }
  expect(longest).toBeLessThanOrEqual(24); // 22 now; drawn evenly, a feature now and then waited over a year
});

test('every day of a week has the same theme', () => {
  const monday = weekTheme('2027-03-01');
  for (let i = 1; i < 7; i++) expect(dailyPlan(addDays('2027-03-01', i)).theme).toBe(monday);
});

test('a rare combination of tiles gets enough attempts to keep all of them', () => {
  // steps + doors + lasers: the first level with all three turns up after more than 6 attempts
  const l = generateDaily('2026-12-23')!;
  expect(l.theme).toBe('fence+door+laser');
  expect(l.mech).toEqual(expect.arrayContaining(['fence', 'door', 'laser']));
}, 120_000);

test('coloured boxes and sticky targets never share a theme: a sticky target is never coloured', () => {
  for (let w = 0; w < 300; w++) {
    const feats = themeFeatures(weekTheme(addDays('2026-01-05', 7 * w)));
    expect(feats.includes('color') && feats.includes('sticky')).toBe(false);
  }
});
