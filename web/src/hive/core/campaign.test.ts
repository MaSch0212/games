import { expect, test } from 'vitest';
import { campaignSlots, CHAPTERS, introLength, LENGTH, mainTier, STRETCH, TECH_LESSONS } from './campaign.js';
import { VARIANTS } from './tips.js';

type Slot = { key: string; chapter: string; tier: number; w: number; h: number; features: string[]; teach?: string; lesson?: string; variant?: string; allow?: string[]; tiling?: string; long?: boolean };
const all = campaignSlots() as Slot[];
const intro = all.slice(0, introLength()), main = all.slice(introLength());
/** The main part's levels as the plan has them, before they change places (a key's number). */
const planned = main.filter((x) => !x.lesson).sort((a, b) => parseInt(a.key.slice(5)) - parseInt(b.key.slice(5)));
const at = (key: string) => all.findIndex((x) => x.key === key);

test('as many levels as Crates (710), keys unique; a shorter build has the same introduction', () => {
  expect(LENGTH).toBe(710);
  expect(all.length).toBe(710);
  expect(new Set(all.map((x) => x.key)).size).toBe(710);
  expect(campaignSlots(200).length).toBe(200);
  expect(campaignSlots(200).slice(0, introLength()).map((x) => x.key)).toEqual(intro.map((x) => x.key));
});

test('the mix: Medium and Hard the most, about a seventh each Easy and Expert, Master rare', () => {
  const n = [0, 0, 0, 0, 0, 0];
  for (const x of all) n[x.tier]++;
  const share = n.map((v) => v / all.length);
  expect(share[1]).toBeGreaterThan(0.13); expect(share[1]).toBeLessThan(0.2);
  expect(share[2]).toBeGreaterThan(0.3); expect(share[2]).toBeLessThan(0.4);
  expect(share[3]).toBeGreaterThan(0.27); expect(share[3]).toBeLessThan(0.36);
  expect(share[4]).toBeGreaterThan(0.12); expect(share[4]).toBeLessThan(0.18);
  expect(n[5]).toBeGreaterThanOrEqual(8); expect(share[5]).toBeLessThan(0.05);
});

test('the introduction teaches: a chapter per clue with two lessons, then Easy and Medium levels, never Hard', () => {
  expect(Math.max(...intro.map((x) => x.tier))).toBe(2);
  expect([...new Set(intro.map((x) => x.chapter))]).toEqual(CHAPTERS.map((c) => c.id));
  for (const ch of CHAPTERS.filter((c) => c.adds.length && c.id !== 'basics')) {
    const mine = intro.filter((x) => x.chapter === ch.id);
    expect(mine.slice(0, 2).map((x) => x.teach), ch.id).toEqual([ch.adds[0], ch.adds[0]]);
    expect(mine.slice(2).some((x) => x.teach || x.lesson), ch.id).toBe(false);
    // its lessons have only its clue besides counts (and line clues, for what stands on them)
    for (const x of mine.slice(0, 2)) expect(x.features.filter((f) => !['count', 'line', ch.adds[0]].includes(f)), x.key).toEqual([]);
  }
  // a chapter's other levels have every clue met so far, and none that comes later
  const met: string[] = [];
  for (const ch of CHAPTERS) {
    met.push(...ch.adds);
    for (const x of intro.filter((y) => y.chapter === ch.id)) expect(x.features.filter((f) => !met.includes(f)), x.key).toEqual([]);
  }
  expect(intro.filter((x) => x.chapter === 'patch' && x.teach).map((x) => x.features)).toEqual([['count', 'patch'], ['count', 'patch']]);
});

test('the first two levels are lessons on one clue; Medium\'s techniques have theirs before the first Medium', () => {
  expect(all.slice(0, 2).map((x) => [x.key, x.tier, x.lesson, x.variant])).toEqual([['basics-t1', 1, 'single', 'full'], ['basics-t2', 1, 'single', 'need']]);
  const firstMedium = all.findIndex((x) => x.tier === 2 && !x.lesson);
  const lessons = all.slice(0, firstMedium).filter((x) => x.lesson && x.tier === 2);
  expect(lessons.map((x) => x.lesson)).toEqual(['inside', 'inside', 'left', 'left', 'count', 'count']);
  expect(all.slice(0, firstMedium).some((x) => x.tier > 1 && !x.lesson)).toBe(false);
});

test('a technique has two lessons right before the first level of the difficulty that asks for it', () => {
  for (const tier of [3, 4] as const) {
    const first = all.findIndex((x) => x.tier >= tier && !x.lesson);
    const want = TECH_LESSONS[tier].flatMap(([tech]) => [tech, tech]);
    expect(all.slice(first - want.length, first).map((x) => x.lesson), String(tier)).toEqual(want);
    expect(all.slice(0, first - want.length).some((x) => x.tier >= tier), String(tier)).toBe(false);
  }
});

test('a technique\'s lesson is tiny, on hexagons, asks for one variation, and may only ask for techniques taught before', () => {
  const order = ['single', 'inside', 'left', 'count', 'overlap', 'holds', 'three'];
  const lessons = all.filter((x) => x.allow);
  expect(lessons.map((x) => x.lesson)).toEqual(order.flatMap((t) => [t, t]));
  for (const x of lessons) {
    expect(x.tiling, x.key).toBeUndefined();
    expect(x.w * x.h, x.key).toBeLessThanOrEqual(70);
    expect(VARIANTS[x.lesson as keyof typeof VARIANTS], x.key).toContain(x.variant);
    expect(x.allow, x.key).toEqual(order.slice(0, order.indexOf(x.lesson!) + 1));
  }
});

test('octagons and blocks have a chapter each at the end of the introduction, opened by an Easy intro of counts', () => {
  const oct = at('oct-intro'), blocks = at('blocks-intro');
  for (const [i, t] of [[oct, 'oct'], [blocks, 'blocks']] as [number, string][]) {
    expect(all[i]).toMatchObject({ tier: 1, features: ['count'], tiling: t, lesson: t });
    expect(all[i + 1]).toMatchObject({ tiling: t, features: ['count', 'line'] });
  }
  expect(all.slice(0, oct).some((x) => x.tiling)).toBe(false);
  expect(all[blocks - 1].chapter).toBe('oct');
  expect(intro[intro.length - 1].chapter).toBe('blocks');
});

test('the main part: every clue mixed, octagons and blocks one level in ten each, a difficulty lower', () => {
  expect(main.every((x) => x.chapter === 'main')).toBe(true);
  const mixed = planned;
  expect(mixed.filter((x) => x.features.length === 9).length / mixed.length).toBeGreaterThan(0.4);
  for (const x of mixed) expect(x.features.length, x.key).toBeGreaterThanOrEqual(7);
  const share = mixed.filter((x) => x.tiling).length / mixed.length;
  expect(share).toBeGreaterThan(0.18); expect(share).toBeLessThan(0.22);
  for (const [i, x] of mixed.entries()) {
    if (!x.tiling) continue;
    expect(x.key, x.key).toMatch(/-(oct|blocks)$/);
    expect(mixed[i - 1]?.tiling, x.key).toBeUndefined();
    expect(x.tier, x.key).toBe(Math.max(1, mainTier(i, mixed.length, intro.length) - 1));
  }
});

test('the main part gets harder: Easy and Medium first, Expert from about 40 %, Master only in the last 15 %', () => {
  const firstOf = (tier: number) => all.findIndex((x) => x.tier === tier && !x.lesson) / all.length;
  expect(main.slice(0, 20).every((x) => x.tier <= 2)).toBe(true);
  expect(firstOf(3)).toBeLessThan(0.2);
  expect(firstOf(4)).toBeGreaterThan(0.38); expect(firstOf(4)).toBeLessThan(0.45);
  expect(firstOf(5)).toBeGreaterThanOrEqual(0.85);
  // about one level in eight there, and the last level of all
  const late = all.slice(Math.floor(all.length * 0.85));
  const masters = late.filter((x) => x.tier === 5).length;
  expect(late.length / masters).toBeGreaterThan(6); expect(late.length / masters).toBeLessThan(11);
  expect(all[all.length - 1].tier).toBe(5);
});

test('the main part does not come round again: no distance between levels at which most look alike (difficulty, size, tiling)', () => {
  const look = (x: Slot) => [x.tier, x.w, x.h, x.tiling].join();
  const alike = (list: Slot[], d: number) => list.slice(d).filter((x, i) => look(x) === look(list[i])).length / (list.length - d);
  expect(alike(planned, 30)).toBeGreaterThan(0.5); // the plan's own turns
  for (let d = 2; d <= 90; d++) expect(alike(main, d), String(d)).toBeLessThan(0.25);
  for (const [i, x] of main.entries()) if (x.tiling) expect(main[i - 1].tiling, x.key).toBeUndefined();
});

test('a level is played near its place in the plan, so a player who has come far keeps all but a few levels won in a row', () => {
  const inPlay = main.filter((x) => !x.lesson);
  inPlay.forEach((x, i) => expect(Math.abs(planned.indexOf(x) - i), x.key).toBeLessThan(STRETCH));
  expect(inPlay.slice(-2)).toEqual(planned.slice(-2));
});

test('every sixth level of the plan is a breather, easier than the levels around it', () => {
  const n = main.filter((x) => !x.lesson).length;
  for (let i = 5; i < n - 2; i += 6) {
    const around = [1, 2, 3, 4].map((d) => mainTier(i - d, n, intro.length));
    expect(mainTier(i, n, intro.length), String(i)).toBeLessThanOrEqual(Math.max(...around));
    expect(mainTier(i, n, intro.length), String(i)).toBeLessThanOrEqual(3);
  }
});

test('only the Masters of the last twentieth may run long, on the biggest board', () => {
  const long = all.map((x, i) => (x.long ? i : -1)).filter((i) => i >= 0);
  expect(long.length).toBeGreaterThanOrEqual(2);
  expect(long.length).toBeLessThanOrEqual(8);
  for (const i of long) { expect(all[i].tier).toBe(5); expect([all[i].w, all[i].h]).toEqual([33, 17]); expect(i / all.length).toBeGreaterThan(0.94); }
  expect(all[all.length - 1].long).toBe(true);
});
