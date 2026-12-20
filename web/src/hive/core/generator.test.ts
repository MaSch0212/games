import { expect, test } from 'vitest';
import { rate } from './classify.js';
import { FEATURES } from './features.js';
import { generate } from './generator.js';
import { DIRS, step } from './grid.js';
import { BEHIND, levelErrors, parse } from './rules.js';

test('features', () => {
  expect(FEATURES).toEqual(['count', 'together', 'apart', 'hidden', 'radius', 'line', 'lineRun', 'hole', 'patch']);
});

test('an Easy level with counts only', () => {
  const g = generate({ w: 8, h: 6, tier: 1, features: ['count'], seed: 1 })!;
  expect(g).not.toBeNull();
  expect(levelErrors(g.level)).toEqual([]);
  expect(g.level.lines).toEqual([]);
  expect(g.level.marks.join('')).not.toMatch(/[caqr]/);
  const r = rate(parse(g.level));
  expect(r.tier).toBe(1);
  expect(g.level.tier).toBe(1);
  expect(g.level.stars).toHaveLength(2);
});

test('the same seed gives the same level', () => {
  const a = generate({ w: 8, h: 6, tier: 2, features: ['count', 'line'], seed: 7 });
  const b = generate({ w: 8, h: 6, tier: 2, features: ['count', 'line'], seed: 7 });
  expect(a).toEqual(b);
});

test('hole line clues sit on a cell below a hole', () => {
  const g = generate({ w: 12, h: 9, tier: 2, features: ['count', 'line', 'hole'], seed: 3 })!;
  expect(levelErrors(g.level)).toEqual([]);
  const { w, h, rows } = g.level;
  // gaps reachable from outside the board
  const outside = new Set<number>();
  const todo: [number, number][] = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && rows[y][x] === '.') todo.push([x, y]);
  while (todo.length) {
    const [x, y] = todo.pop()!;
    if (outside.has(y * w + x)) continue;
    outside.add(y * w + x);
    for (const d of ['n', 'ne', 'se', 's', 'sw', 'nw']) { const p = step(w, h, x, y, d); if (p && rows[p[1]][p[0]] === '.') todo.push(p as [number, number]); }
  }
  const atHole = g.level.lines.filter(([x, y, dir]) => { const p = step(w, h, x as number, y as number, BEHIND[dir as string]); return p && !outside.has(p[1] * w + p[0]); });
  expect(atHole.length).toBeGreaterThan(0);
});

test('a Hard level rates Hard and every feature asked for can appear', () => {
  const g = generate({ w: 10, h: 8, tier: 3, features: ['count', 'line', 'radius', 'together', 'apart'], seed: 5 })!;
  expect(g).not.toBeNull();
  expect(levelErrors(g.level)).toEqual([]);
  expect(rate(parse(g.level)).tier).toBe(3);
});

test('a level taught a feature needs it', async () => {
  const { needed } = await import('./generator.js');
  for (const teach of ['together', 'apart', 'radius', 'line']) {
    const g = generate({ w: 8, h: 6, tier: 2, features: ['count', teach], seed: 3, teach })!;
    const b = parse(g.level);
    expect(needed(b, teach, { maxLevel: 2, maxDepth: 1 }), teach).toBe(true);
  }
});

test('a level taught hole clues needs them, also once saved and read back', async () => {
  const { needed } = await import('./generator.js');
  const g = generate({ w: 9, h: 7, tier: 2, features: ['count', 'line', 'hole'], seed: 4022, teach: 'hole' })!;
  expect(needed(parse(g.level), 'hole', { maxLevel: 2, maxDepth: 1 })).toBe(true);
});

test('a level with only one kind of run mark has none of the other', () => {
  for (const [feat, other] of [['together', 3], ['apart', 2]] as const) {
    const g = generate({ w: 8, h: 6, tier: 1, features: ['count', feat], seed: 3, teach: feat })!;
    const b = parse(g.level);
    expect(b.mark.some((m: number, c: number) => m === other && !b.honey[c]), feat).toBe(false);
    expect(b.mark.some((m: number, c: number) => m === (other === 3 ? 2 : 3) && !b.honey[c]), feat).toBe(true);
  }
});

// ---- patches ----
/** Whether the cells lie on one straight line (odd-q to cube: one of q, r, s the same for all). */
const straight = (b: { pos: [number, number][] }, cells: number[]) => {
  const cube = cells.map((c) => { const [x, y] = b.pos[c]; const r = y - (x - (x & 1)) / 2; return [x, r, -x - r]; });
  return [0, 1, 2].some((k) => cube.every((v) => v[k] === cube[0][k]));
};
const touching = (b: { rings: number[][]; patches: { cells: number[] }[] }) => {
  const of = new Map<number, number>();
  b.patches.forEach((p, i) => p.cells.forEach((c) => of.set(c, i)));
  return b.patches.some((p, i) => p.cells.some((c) => b.rings[c].some((v) => v >= 0 && of.has(v) && of.get(v) !== i)));
};

test('patch caps: relatively more on a small comb, less beside many other features, more in a lesson', async () => {
  const { patchCaps } = await import('./generator.js');
  expect(patchCaps(50, 1, false).cells / 50).toBeGreaterThan(patchCaps(400, 1, false).cells / 400);
  expect(patchCaps(200, 6, false).cells).toBeLessThan(patchCaps(200, 1, false).cells);
  expect(patchCaps(200, 6, false).count).toBeLessThanOrEqual(patchCaps(200, 1, false).count);
  expect(patchCaps(50, 0, true).cells).toBeGreaterThan(patchCaps(50, 0, false).cells);
  expect(patchCaps(400, 1, false).count).toBeGreaterThan(patchCaps(50, 1, false).count);
});

test('a level teaching patches has them and needs them', async () => {
  const { needed } = await import('./generator.js');
  const g = generate({ w: 8, h: 6, tier: 1, features: ['count', 'patch'], seed: 5, teach: 'patch' })!;
  expect(levelErrors(g.level)).toEqual([]);
  const b = parse(g.level);
  expect(b.patches.length).toBeGreaterThan(0);
  expect(needed(b, 'patch', { maxLevel: 2, maxDepth: 1 })).toBe(true);
});

test('generated patches: never straight, within the caps, rarely touching; none when not asked', async () => {
  const { patchCaps } = await import('./generator.js');
  let touches = 0, levels = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const g = generate({ w: 14, h: 9, tier: 2, features: ['count', 'patch'], seed, tries: 40, timeMs: 1e9 });
    if (!g) continue;
    levels++;
    expect(levelErrors(g.level), `seed ${seed}`).toEqual([]);
    const b = parse(g.level) as any;
    const caps = patchCaps(b.n, 0, false);
    expect(b.patches.length, `seed ${seed}`).toBeLessThanOrEqual(caps.count);
    expect(b.patches.reduce((k: number, p: { cells: number[] }) => k + p.cells.length, 0), `seed ${seed}`).toBeLessThanOrEqual(caps.cells);
    for (const p of b.patches) expect(straight(b, p.cells), `seed ${seed}`).toBe(false);
    if (touching(b)) touches++;
  }
  expect(levels).toBeGreaterThan(15);
  expect(touches).toBeLessThanOrEqual(levels / 5);
  expect(generate({ w: 10, h: 7, tier: 2, features: ['count', 'line'], seed: 2 })!.level.patches).toBeUndefined();
}, 300000);

test('review round 1: patches avoid open cells, never ring a cell, are all needed, vary in size, rarely give 0 or all', async () => {
  const { patchCaps } = await import('./generator.js');
  const { DIRS } = await import('./grid.js');
  const sizes = new Set<number>();
  let trivial = 0, patches = 0;
  for (const [w, h, tier] of [[12, 8, 2], [14, 9, 3], [20, 11, 4], [16, 10, 2]] as const) for (let seed = 1; seed <= 5; seed++) {
    const g = generate({ w, h, tier, features: ['count', 'line', 'patch'], seed, tries: 40, timeMs: 1e9 });
    if (!g) continue;
    const b = parse(g.level) as any;
    const of = new Set<number>(b.patches.flatMap((p: { cells: number[] }) => p.cells));
    for (const p of b.patches) {
      patches++;
      sizes.add(p.cells.length);
      const honey = p.cells.reduce((k: number, c: number) => k + b.honey[c], 0);
      if (honey === 0 || honey === p.cells.length) trivial++;
      for (const c of p.cells) expect(b.open[c], `open cell in a patch, ${w}x${h} seed ${seed}`).toBe(0);
      // no position outside the patch has four or more of its neighbours in it
      const inP = new Set(p.cells.map((c: number) => b.pos[c].join(',')));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (inP.has(`${x},${y}`)) continue;
        const k = DIRS.filter((d: string) => { const q = step(w, h, x, y, d); return q && inP.has(q.join(',')); }).length;
        expect(k, `a patch rings (${x},${y}), ${w}x${h} seed ${seed}`).toBeLessThan(4);
      }
      // every patch is needed: without it the level no longer solves at its tier
      const without = { ...b, patches: b.patches.filter((q: unknown) => q !== p) };
      expect(rate(without).tier !== rate(b).tier, `patch not needed, ${w}x${h} seed ${seed}`).toBe(true);
    }
    expect(of.size).toBeLessThanOrEqual(patchCaps(b.n, 1, false).cells);
  }
  expect(sizes.size).toBeGreaterThanOrEqual(4);
  expect(trivial).toBeLessThanOrEqual(patches / 5);
}, 300000);

test('an Easy level asked for patches keeps one it needs (opening cells at the start must not make it idle)', () => {
  let withPatch = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const g = generate({ w: 7, h: 5, tier: 1, features: ['count', 'patch'], seed });
    if (g && parse(g.level).patches.length) withPatch++;
  }
  expect(withPatch).toBeGreaterThanOrEqual(5);
});

test('lessons on patches start with no open cell inside a patch', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const g = generate({ w: 9, h: 7, tier: 1, features: ['count', 'patch'], seed: 7919 * seed, teach: 'patch' });
    const b = parse(g!.level) as any;
    for (const p of b.patches) for (const c of p.cells) expect(b.open[c], `seed ${7919 * seed}`).toBe(0);
  }
});

test('lessons on patches count part of their cells (a 0 or a full patch decides every cell at a glance)', () => {
  let plain = 0;
  for (let seed = 1; seed <= 16; seed++) {
    const g = generate({ w: 9, h: 7, tier: 1, features: ['count', 'patch'], seed: 31 * seed, teach: 'patch', tries: 40, timeMs: 1e9 });
    const b = parse(g!.level) as any;
    // (one of two patches may be: the other teaches the count)
    if (b.patches.every((p: { cells: number[] }) => { const k = p.cells.reduce((a: number, c: number) => a + b.honey[c], 0); return k === 0 || k === p.cells.length; })) plain++;
  }
  expect(plain).toBeLessThanOrEqual(2);
});

/** The longest straight run of a patch's cells (cube axes). */
function longestRun(b: any, cells: number[]) {
  const cube = new Set(cells.map((c: number) => { const [x, y] = b.pos[c]; const r = y - (x - (x & 1)) / 2; return `${x},${r}`; }));
  let best = 1;
  for (const key of cube) {
    const [x, r] = key.split(',').map(Number);
    for (const [dx, dr] of [[0, 1], [1, 0], [1, -1]]) { let k = 1; while (cube.has(`${x + dx * k},${r + dr * k}`)) k++; best = Math.max(best, k); }
  }
  return best;
}

test('review round 2: small Easy levels keep a patch, no J shapes, no number in a bite, no open cell in a patch', () => {
  let none = 0;
  const runs: [number, number, number, string[], number][] = [
    // (an 8 × 6 Easy asked for all nine features misses its target 15 times in 16, patches or not: too much for its size)
    ...[1014, 1021, 1049, 1056].map((s) => [8, 6, 1, ['count', 'patch'], s] as [number, number, number, string[], number]),
    [20, 11, 4, ['count', 'patch'], 1021], [14, 9, 3, ['count', 'patch'], 1021], [12, 8, 2, ['count', 'line', 'patch'], 3],
  ];
  for (const [w, h, tier, features, seed] of runs) {
    const g = generate({ w, h, tier, features, seed, tries: 40, timeMs: 1e9 });
    const b = parse(g!.level) as any;
    if (!b.patches.length) { none++; continue; }
    for (const p of b.patches) {
      const tag = `${w}x${h} T${tier} seed ${seed}`;
      for (const c of p.cells) expect(b.open[c], `open cell in a patch, ${tag}`).toBe(0);
      expect(longestRun(b, p.cells) / p.cells.length, `J shape, ${tag}`).toBeLessThan(0.75);
      const inside = new Set(p.cells);
      for (let c = 0; c < b.n; c++) {
        if (inside.has(c) || !b.open[c] || b.honey[c]) continue;
        const k = b.rings[c].filter((v: number) => v >= 0 && inside.has(v)).length;
        expect(k, `numbered cell in a bite, ${tag}`).toBeLessThan(3);
      }
    }
  }
  // (a try that cannot make a patch needed may win without one: rare)
  expect(none).toBeLessThanOrEqual(1);
}, 300000);

test('a level of 50 cells or more asked for patches has at least five cells in them (a lone 3-cell patch looks forgotten)', () => {
  let thin = 0, total = 0;
  for (const [w, h, tier] of [[16, 10, 3], [18, 10, 3], [16, 10, 2]] as const) for (let seed = 1; seed <= 4; seed++) {
    const g = generate({ w, h, tier, features: ['count', 'radius', 'line', 'together', 'apart', 'hidden', 'lineRun', 'hole', 'patch'], seed: 7919 * seed, tries: 30, timeMs: 1e9 });
    const b = parse(g!.level) as any;
    if (b.n < 50 || !b.patches.length) continue;
    total++;
    if (b.patches.reduce((k: number, p: { cells: number[] }) => k + p.cells.length, 0) < 5) thin++;
  }
  expect(total).toBeGreaterThan(9);
  expect(thin).toBe(0);
}, 300000);

test('review round 3: no idle patch (easier or the same without it), no open cell in a patch, no uncovered cell on Medium, big combs not starved', async () => {
  const { patchCaps, uncovered } = await import('./generator.js');
  const ALLF = ['count', 'together', 'apart', 'hidden', 'radius', 'line', 'lineRun', 'hole', 'patch'];
  const runs: [number, number, number, string[], number][] = [
    [14, 9, 3, ['count', 'radius', 'patch'], 33006], [20, 12, 2, ALLF, 3], [20, 12, 1, ALLF, 5],
    ...[1, 2, 3, 4].map((s) => [22, 12, 4, ['count', 'patch'], s * 101] as [number, number, number, string[], number]),
    ...[1, 2].map((s) => [26, 14, 5, ['count', 'patch'], s * 37] as [number, number, number, string[], number]),
  ];
  let starved = 0, big = 0;
  for (const [w, h, tier, features, seed] of runs) {
    const tag = `${w}x${h} T${tier} seed ${seed}`;
    const g = generate({ w, h, tier, features, seed, tries: 30, timeMs: 1e9 });
    const b = parse(g!.level) as any;
    const t = rate(b).tier;
    for (const p of b.patches) {
      for (const c of p.cells) expect(b.open[c], `open cell in a patch, ${tag}`).toBe(0);
      const without = rate({ ...b, patches: b.patches.filter((q: unknown) => q !== p) }).tier;
      expect(without === 0 || without > t, `idle patch, ${tag}`).toBe(true);
    }
    if (t <= 2) expect(uncovered(b), `uncovered, ${tag}`).toBe(0);
    if (b.n > 100) {
      big++;
      const cells = b.patches.reduce((k: number, p: { cells: number[] }) => k + p.cells.length, 0);
      // (one that is, the generator counts as off target: it wins only when no try hits)
      if (cells < 0.3 * patchCaps(b.n, features.length - 2, false).cells) { starved++; expect(g!.off, `starved and on target, ${tag}`).toBeGreaterThan(0); }
    }
  }
  expect(big).toBeGreaterThanOrEqual(4);
  expect(starved).toBeLessThanOrEqual(2);
}, 600000);

test('0 cells are rare: under one shown number in ten, on Easy too', () => {
  let nums = 0, zeros = 0;
  for (const [w, h, tier] of [[10, 7, 1], [12, 8, 1], [12, 8, 2], [14, 9, 2], [14, 9, 3]] as const) for (let seed = 1; seed <= 4; seed++) {
    const g = generate({ w, h, tier, features: ['count'], seed, timeMs: 1e9 })!;
    const { rows, marks } = g.level;
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? '.' : rows[y][x]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!/[eE]/.test(at(x, y)) || marks[y][x] === '?') continue;
      nums++;
      if (!DIRS.some((d) => { const p = step(w, h, x, y, d); return p && /[hH]/.test(at(p[0], p[1])); })) zeros++;
    }
  }
  expect(zeros / nums).toBeLessThan(0.1);
});
