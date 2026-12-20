import { describe, expect, it, test } from 'vitest';
import { addDays } from '../../sokoban/core/dates.js';
import { levelErrors } from './rules.js';
import { DAY_SIZES, DAY_TIERS, PAR_MAX, THEME_GAP, THEMES, generateHiveDaily, generateHiveHoliday, weekTheme } from './server.js';

describe('Hive daily challenges', () => {
  it('gives a date a valid level of its weekday’s tier, board and the week’s clue', () => {
    for (const date of ['2026-12-21', '2026-12-23']) { // a Monday and a Wednesday (Hard)
      const day = date === '2026-12-21' ? 0 : 2;
      const l = generateHiveDaily(date)!;
      expect(l.id).toBe('hdaily-' + date);
      expect(l.date).toBe(date);
      expect(l.tier).toBe(DAY_TIERS[day]);
      expect([l.w, l.h]).toEqual(DAY_SIZES[day]);
      expect(levelErrors(l)).toEqual([]);
      expect(l.stars).toHaveLength(2);
      expect(l.par).toBeGreaterThan(0);
      const theme = weekTheme(date);
      expect(l.theme).toBe(theme.id);
      expect(l.features).toEqual(theme.features);
    }
  }, 60000);

  it('plays Hard Monday to Thursday and Expert Friday to Sunday, as Sokoban does', () => {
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

  it('never gives a week the theme of the weeks just before', () => {
    const ids = THEMES.map((t) => t.id);
    expect(ids).toEqual(['plain', 'radius', 'line', 'together', 'apart', 'hidden', 'lineRun', 'hole', 'patch', 'octagons', 'blocks']);
    let monday = '2024-01-01';
    const seen: string[] = [];
    for (let w = 0; w < 300; w++, monday = addDays(monday, 7)) {
      const theme = weekTheme(monday).id;
      expect(seen.slice(-THEME_GAP)).not.toContain(theme);
      // the whole week shares it
      expect(weekTheme(addDays(monday, 6)).id).toBe(theme);
      seen.push(theme);
    }
    expect(new Set(seen).size).toBe(THEMES.length);
  });

  it('makes a holiday level with the plan’s id and days', () => {
    const l = generateHiveHoliday('christmas', 2026, 1)!;
    expect(l.id).toBe('hholiday-christmas-2026-1');
    expect(l.tier).toBe(2);
    expect(l.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(levelErrors(l)).toEqual([]);
  }, 60000);
});

test('the weeks before patches came keep their themes; patch weeks come after', async () => {
  const { weekTheme } = await import('./server.js');
  const pinned = [["2026-06-08","lineRun"],["2026-06-15","apart"],["2026-06-22","together"],["2026-06-29","hole"],["2026-07-06","plain"],["2026-07-13","line"],["2026-07-20","hidden"],["2026-07-27","lineRun"],["2026-08-03","radius"],["2026-08-10","together"],["2026-08-17","apart"],["2026-08-24","hole"],["2026-08-31","plain"],["2026-09-07","radius"],["2026-09-14","lineRun"],["2026-09-21","apart"],["2026-09-28","together"],["2026-10-05","plain"],["2026-10-12","hole"],["2026-10-19","hidden"],["2026-10-26","line"],["2026-11-02","radius"],["2026-11-09","lineRun"],["2026-11-16","together"],["2026-11-23","hidden"],["2026-11-30","hole"],["2026-12-07","plain"],["2026-12-14","line"],["2026-12-21","apart"],["2026-12-28","lineRun"]];
  for (const [date, id] of pinned) expect(weekTheme(date).id, date).toBe(id);
  const later = Array.from({ length: 40 }, (_, i) => weekTheme(new Date(Date.UTC(2027, 0, 4 + 7 * i)).toISOString().slice(0, 10)));
  expect(later.some((t) => t.id === 'patch')).toBe(true);
  expect(later.find((t) => t.id === 'patch')!.features).toEqual(['count', 'patch']);
});

test('from TILING_FROM about one week in five has octagons or blocks, the gap kept; before it nothing changes', async () => {
  const { TILING_FROM } = await import('./server.js');
  expect(TILING_FROM).toBe('2027-01-18');
  let monday = '2024-01-01';
  for (; monday < TILING_FROM; monday = addDays(monday, 7)) expect(weekTheme(monday).tiling, monday).toBeUndefined();
  const seen: string[] = [];
  let tiled = 0;
  const kinds = new Set<string>();
  for (let w = 0; w < 500; w++, monday = addDays(monday, 7)) {
    const theme = weekTheme(monday);
    expect(seen.slice(-THEME_GAP)).not.toContain(theme.id);
    seen.push(theme.id);
    if (theme.tiling) { tiled++; kinds.add(theme.tiling); }
  }
  expect(tiled / 500).toBeGreaterThan(0.16);
  expect(tiled / 500).toBeLessThan(0.24);
  expect([...kinds].sort()).toEqual(['blocks', 'oct']);
});

test('a tiling day: its level has the tiling, every clue but the day\'s dropped ones', async () => {
  const { TILING_FROM } = await import('./server.js');
  let monday = TILING_FROM;
  for (let i = 0; i < 60 && !weekTheme(monday).tiling; i++) monday = addDays(monday, 7);
  const theme = weekTheme(monday);
  const l = generateHiveDaily(monday, { budgetMs: 3000 }) as any; // Monday drops patches and holes
  expect(l.theme).toBe(theme.id);
  expect(l.tiling).toBe(theme.tiling);
  expect(l.features).toEqual(['count', 'radius', 'line', 'together', 'apart', 'hidden', 'lineRun']);
  expect(levelErrors(l)).toEqual([]);
  const sunday = generateHiveDaily(addDays(monday, 6), { budgetMs: 1 }) as any;
  expect(sunday.features).toEqual(theme.features);
}, 60000);

test('holiday levels from TILING_FROM: about one in five on octagons or blocks; the ones before unchanged', async () => {
  const { holidayTiling, TILING_FROM } = await import('./server.js');
  const { HOLIDAYS, holidayPlan } = await import('../../sokoban/core/holidays.js');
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
