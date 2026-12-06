// Verifies every Sokoban level is well-formed and solvable (BFS over box+player state).
// Usage: node tools/solve.mjs
import { LEVELS } from '../games/sokoban/levels.js';

const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];

function parse(rows) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const walls = new Set(), targets = new Set(), boxes = [];
  let player = null;
  rows.forEach((row, y) => {
    for (let x = 0; x < w; x++) {
      const c = row[x] ?? ' ', k = y * w + x;
      if (c === '#') walls.add(k);
      if (c === '.' || c === '*' || c === '+') targets.add(k);
      if (c === '$' || c === '*') boxes.push(k);
      if (c === '@' || c === '+') player = k;
    }
  });
  return { w, h, walls, targets, boxes, player };
}

function solve({ w, walls, targets, boxes, player }, limit = 3_000_000) {
  const key = (p, bs) => p + '|' + [...bs].sort((a, b) => a - b).join(',');
  const start = { p: player, b: boxes };
  const seen = new Set([key(player, boxes)]);
  let frontier = [{ ...start, d: 0 }];
  while (frontier.length && seen.size < limit) {
    const next = [];
    for (const s of frontier) {
      if (s.b.every(b => targets.has(b))) return s.d;
      for (const [dx, dy] of DIRS) {
        const np = s.p + dy * w + dx;
        if (walls.has(np)) continue;
        const bi = s.b.indexOf(np);
        let nb = s.b;
        if (bi >= 0) {
          const bp = np + dy * w + dx;
          if (walls.has(bp) || s.b.includes(bp)) continue;
          nb = s.b.slice(); nb[bi] = bp;
        }
        const k = key(np, nb);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push({ p: np, b: nb, d: s.d + 1 });
      }
    }
    frontier = next;
  }
  return null;
}

let bad = 0;
LEVELS.forEach((rows, i) => {
  const lv = parse(rows);
  const problems = [];
  if (lv.player == null) problems.push('no player');
  if (lv.boxes.length !== lv.targets.size) problems.push(`${lv.boxes.length} boxes vs ${lv.targets.size} targets`);
  const moves = problems.length ? null : solve(lv);
  if (!problems.length && moves == null) problems.push('no solution found (or search limit hit)');
  if (problems.length) bad++;
  console.log(`Level ${i + 1}: ${problems.length ? 'FAIL ' + problems.join('; ') : 'ok, ' + moves + ' moves'}`);
});
process.exit(bad ? 1 : 0);
