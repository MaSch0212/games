import { describe, expect, it, test } from 'vitest';
import { addDays } from '../../crates/core/dates.js';
import { FEATURES, clueMix } from './features.js';
import { levelErrors } from './rules.js';
import { DAY_SIZES, DAY_TIERS, PAR_MAX, THEME_GAP, THEMES, generateHiveDaily, generateHiveHoliday, weekTheme } from './server.js';

describe('Hive daily challenges', () => {
  it('gives a date a valid level of its weekday’s tier, board and the week’s clue', () => {
    for (const date of ['2026-12-21', '2026-12-23']) { // a Monday and a Wednesday (Hard)
      const day = date === '2026-12-21' ? 0 : 2;
      const l = generateHiveDaily(date)!;
      expect(l.id).toBe('h2daily-' + date); // (the 2: the levels' make, MAKE)
      expect(l.date).toBe(date);
      expect(l.tier).toBe(DAY_TIERS[day]);
      expect([l.w, l.h]).toEqual(DAY_SIZES[day]);
      expect(levelErrors(l)).toEqual([]);
      expect(l.stars).toHaveLength(2);
      expect(l.par).toBeGreaterThan(0);
      expect(l.theme).toBe(weekTheme(date).id);
      expect(l.features).toEqual(clueMix('hive-daily-' + date));
    }
  }, 60000);

  it('plays Hard Monday to Thursday and Expert Friday to Sunday, as Crates does', () => {
    expect(DAY_TIERS).toEqual([3, 3, 3, 3, 4, 4, 4]);
  });

  it('keeps a Sunday within ten minutes of par, on a smaller board when the biggest runs longer', () => {
    expect(PAR_MAX).toBe(600);
    for (const date of ['2026-12-27', '2027-01-03']) {
      const l = generateHiveDaily(date, { budgetMs: 8000 })!;
      expect(l.tier).toBe(4);
      expect(l.par).toBeLessThanOrEqual(PAR_MAX);
      expect(levelErrors(l)).toEqual([]);
    }
  }, 240000);

  it('themes a week by its cells: hexagons, now and then octagons or blocks', () => {
    expect(THEMES.map((t) => t.id)).toEqual(['hexagons', 'octagons', 'blocks']);
    let monday = '2024-01-01';
    for (let w = 0; w < 300; w++, monday = addDays(monday, 7)) {
      // the whole week shares it
      expect(weekTheme(addDays(monday, 6)).id).toBe(weekTheme(monday).id);
    }
  });

  it('makes a holiday level with the plan’s id and days', () => {
    const l = generateHiveHoliday('christmas', 2026, 1)!;
    expect(l.id).toBe('h2holiday-christmas-2026-1');
    expect(l.tier).toBe(2);
    expect(l.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(levelErrors(l)).toEqual([]);
  }, 60000);
});

test('a level has nearly every clue: all in about half, one or two left out in the rest, counts and lines always', () => {
  const left = [0, 0, 0];
  for (let i = 0; i < 1000; i++) {
    const mix = clueMix('k' + i);
    expect(mix).toContain('count');
    expect(mix).toContain('line');
    left[FEATURES.length - mix.length]++;
  }
  expect(left[0]).toBeGreaterThan(400);
  expect(left[1]).toBeGreaterThan(250);
  expect(left[2]).toBeGreaterThan(80);
  expect(left[0] + left[1] + left[2]).toBe(1000);
});

test('from TILING_FROM about one week in five has octagons or blocks, the gap kept; before it nothing changes', async () => {
  const { TILING_FROM } = await import('./server.js');
  expect(TILING_FROM).toBe('2027-01-18');
  let monday = '2024-01-01';
  for (; monday < TILING_FROM; monday = addDays(monday, 7)) expect(weekTheme(monday).id, monday).toBe('hexagons');
  const seen: string[] = [];
  let tiled = 0;
  const kinds = new Set<string>();
  for (let w = 0; w < 500; w++, monday = addDays(monday, 7)) {
    const theme = weekTheme(monday);
    if (theme.tiling !== 'hex') {
      expect(seen.slice(-THEME_GAP)).not.toContain(theme.id);
      tiled++; kinds.add(theme.tiling);
    }
    seen.push(theme.id);
  }
  expect(tiled / 500).toBeGreaterThan(0.16);
  expect(tiled / 500).toBeLessThan(0.24);
  expect([...kinds].sort()).toEqual(['blocks', 'oct']);
});

test('a tiling day: its level has the week\'s cells and its own clue mix', async () => {
  const { TILING_FROM } = await import('./server.js');
  let monday = TILING_FROM;
  for (let i = 0; i < 60 && weekTheme(monday).tiling === 'hex'; i++) monday = addDays(monday, 7);
  const theme = weekTheme(monday);
  const l = generateHiveDaily(monday, { budgetMs: 3000 }) as any;
  expect(l.theme).toBe(theme.id);
  expect(l.tiling).toBe(theme.tiling);
  expect(l.features).toEqual(clueMix('hive-daily-' + monday));
  expect(levelErrors(l)).toEqual([]);
}, 60000);

test('holiday levels from TILING_FROM: about one in five on octagons or blocks; the ones before unchanged', async () => {
  const { holidayTiling, TILING_FROM } = await import('./server.js');
  const { HOLIDAYS, holidayPlan } = await import('../../crates/core/holidays.js');
  const xmas = holidayPlan('christmas', 2026, 1);
  expect(xmas.from < TILING_FROM).toBe(true);
  expect(holidayTiling(xmas)).toBeNull();
  let n = 0, total = 0;
  for (const h of HOLIDAYS) {
    for (let y = 2027; y < 2047; y++) {
      for (let k = 1; k <= 3; k++) {
        let p; try { p = holidayPlan(h, y, k); } catch { continue; }
        if (!p || p.from < TILING_FROM) continue;
        total++;
        if (holidayTiling(p)) n++;
      }
    }
  }
  expect(total).toBeGreaterThan(150);
  expect(n / total).toBeGreaterThan(0.12);
  expect(n / total).toBeLessThan(0.28);
});
