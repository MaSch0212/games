import { describe, expect, it } from 'vitest';
import { ABOVE, arcadeLevel, boardRows, depth, grow, HEIGHT, LOSE_ROW, newBoard, pointsFor, restoreBoard, rushLost, segment, speedAt, travelAt, VMAX } from './arcade.js';
import { COLS, draw, DROUGHT, landings, lowestRow, shoot } from './engine.js';
import { generateLevel, targetTier } from './endless-gen.js';

/** The shot that scores most (a simple player). */
function bestShot(L: ReturnType<typeof arcadeLevel>, st: any) {
  let best: any = null, bp = -1;
  for (const [, deg] of landings(L, st)) { const s = shoot(L, st, deg); if (s && pointsFor(s) > bp) { bp = pointsFor(s); best = s; } }
  return best;
}

describe('bubbles colour draw', () => {
  it('lets no colour on the board stay away long, and still repeats colours', () => {
    for (const k of [3, 4, 5, 6]) {
      const mask = Array.from({ length: k }, (_, i) => 1 << (i + 1)).reduce((a, b) => a | b);
      let rng = 4321 + k, wait = 0, prev = 0, twice = 0, color: number;
      const since = Array(k + 1).fill(0);
      for (let i = 0; i < 20000; i++) {
        [rng, color, wait] = draw(rng, mask, wait);
        expect(since[color]).toBeLessThanOrEqual(k + DROUGHT);
        if (color === prev) twice++;
        prev = color;
        for (let c = 1; c <= k; c++) since[c] = c === color ? 0 : since[c] + 1;
      }
      expect(twice / 20000).toBeGreaterThan(0.05); // not a fixed rotation
    }
  });
});

describe('bubbles zen and rush', () => {
  it('makes segments of an even number of rows with a full bottom row', () => {
    let s = 99;
    for (let k = 0; k < 30; k++) {
      const [rows, next, tier] = segment(s, k % 2 ? 'rush' : 'zen');
      s = next;
      expect(rows.length % 2).toBe(0);
      expect(rows[rows.length - 1]).not.toContain('.');
      expect(rows[rows.length - 1].length).toBe(COLS - 1); // the last row is an odd one
      if (k % 2) expect(tier).toBeLessThanOrEqual(3); // Rush goes up to Hard
    }
  });

  it('keeps Zen going: rows come from above, the board stays inside its height, colours are always there', () => {
    const L = arcadeLevel('zen', 5);
    let st = newBoard(L, 5), points = 0;
    for (let k = 0; k < 150; k++) {
      const shot = bestShot(L, st);
      points += pointsFor(shot);
      st = grow(L, shot.state).state;
      expect(st.top).toBeGreaterThanOrEqual(ABOVE);
      expect(lowestRow(L, st.cells)).toBeLessThan(HEIGHT - 4);
      expect(st.cur).toBeGreaterThan(0);
      expect(st.next).toBeGreaterThan(0);
    }
    expect(points).toBeGreaterThan(1000);
  });

  it('plays the same from the same seed, and a saved Zen board comes back as it was', () => {
    const L = arcadeLevel('zen', 1);
    const a = newBoard(L, 77), b = newBoard(L, 77);
    expect(Array.from(a.cells)).toEqual(Array.from(b.cells));
    const back = restoreBoard(L, { rows: boardRows(L, a), rng: a.rng, seg: a.seg, cur: a.cur, next: a.next, shots: a.shots, points: 30, tier: a.tier });
    expect(Array.from(back.cells)).toEqual(Array.from(a.cells));
    expect([back.cur, back.next, back.top, back.points]).toEqual([a.cur, a.next, a.top, 30]);
  });

  it('slides Rush down by the clock, faster up to the top speed, and ends at the line', () => {
    expect(speedAt(0)).toBeLessThan(speedAt(60));
    expect(speedAt(10_000)).toBe(VMAX);
    expect(travelAt(120) - travelAt(60)).toBeGreaterThan(travelAt(60));
    const L = arcadeLevel('rush', 3);
    let st = newBoard(L, 3);
    expect(depth(L, st)).toBeLessThan(LOSE_ROW);
    // nobody shoots: the board comes down until the run ends
    let t = 0;
    while (!rushLost(L, st) && t < 600) { st = grow(L, { ...st, top: st.top - (travelAt(t + 1) - travelAt(t)) }).state; t++; }
    expect(rushLost(L, st)).toBe(true);
    expect(t).toBeGreaterThan(20);
  });

  it('makes Endless levels of the asked difficulty', () => {
    expect(targetTier(() => 0.5, 'hard')).toBe(3);
    const lv = generateLevel({ target: 1, budgetMs: 4000, seed0: 4242 })!;
    expect(lv.exact).toBe(true);
    expect(lv.tier).toBe(1);
    expect(lv.cols).toBe(COLS);
    expect(lv.shots).toBeGreaterThan(lv.par);
  });
});
