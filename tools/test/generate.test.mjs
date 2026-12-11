// The generator takes shortcuts that must not change what it produces. This compares it with the straightforward
// versions on many rooms and seeds:
//   proposeGoals   explores only as deep as the wanted pushes and reads the node store directly
//   generateLevel  does not solve levels whose rating shows they cannot be picked
// Usage: node tools/test/generate.test.mjs [--rooms 300] [--levels 40]
import { parseLevel } from '../../web/src/sokoban/core/engine.js';
import { Search } from '../../web/src/sokoban/core/fast.js';
import { makeRng, layout, proposeGoals } from '../../web/src/sokoban/core/generator.js';
import { configFor, decorative, stickyRows, exitRows, generateLevel, rate, WANT, SIZE_CFG, DEFAULTS, targetTier } from '../../web/src/sokoban/core/endless-gen.js';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? Number(process.argv[i + 1]) : def; };
let bad = 0;
const fail = (msg) => { bad++; console.log('FAIL', msg); };

// ----- reference proposeGoals: the whole push graph, boxes as objects, assignment over a Map -----
function boxDistances(L, from) {
  const n = L.n, w = L.w, h = L.h, { kind, aux } = L;
  const nb = (x, di) => { const cx = x % w, cy = (x / w) | 0; return di === 0 ? (cy > 0 ? x - w : -1) : di === 1 ? (cy < h - 1 ? x + w : -1) : di === 2 ? (cx > 0 ? x - 1 : -1) : (cx < w - 1 ? x + 1 : -1); };
  const d = new Uint16Array(n).fill(0xffff), queue = [from];
  d[from] = 0;
  for (let qi = 0; qi < queue.length; qi++) {
    const x = queue[qi];
    for (let di = 0; di < 4; di++) {
      const p = nb(x, di ^ 1);
      if (p < 0 || kind[p] === 1 || (kind[p] === 4 && aux[p] !== di) || (kind[x] === 4 && aux[x] !== di) || (kind[p] === 11 && aux[p] === (di ^ 1))) continue;
      for (let cur = x, dir = di, steps = 0; steps <= n; steps++) {
        const c = nb(cur, dir);
        if (c < 0 || kind[c] === 1 || kind[c] === 8 || (kind[c] === 4 && aux[c] !== dir)) break;
        if (d[c] === 0xffff) { d[c] = d[x] + 1; queue.push(c); }
        if (kind[c] === 13 && L.twin[c] >= 0 && d[L.twin[c]] === 0xffff) { d[L.twin[c]] = d[x] + 1; queue.push(L.twin[c]); }
        cur = c;
        if (kind[c] === 12) dir = [[3, 2, 1, 0], [2, 3, 0, 1]][aux[c]][dir]; // a deflector turns it
        else if (kind[c] === 11) dir = aux[c];
        else if (kind[c] !== 3) break;
      }
    }
    if (L.mech.includes('pull') && !L.sticky[x]) for (let di = 0; di < 4; di++) { // pulls
      const y = nb(x, di), z = y < 0 ? -1 : nb(y, di);
      if (z < 0 || kind[y] === 1 || kind[y] === 8 || kind[z] === 1 || (kind[y] === 4 && aux[y] !== di) || (kind[z] === 4 && aux[z] !== di) || (kind[y] === 11 && aux[y] === (di ^ 1))) continue;
      if (d[y] === 0xffff) { d[y] = d[x] + 1; queue.push(y); }
    }
  }
  return d;
}
function refProposeGoals(rng, rows, want, { count = 3, maxStates = 60000 } = {}) {
  const L = parseLevel(rows);
  if (L.start.p < 0 || !L.start.bp.length) return [];
  const S = new Search(L, L.start, { noGoal: true });
  const G = S.explore({ maxStates });
  const { w } = L, startBoxes = S.boxesOf(S.root);
  const startAt = new Map(startBoxes.map((b) => [b.pos, b.col]));
  const dists = startBoxes.map((b) => boxDistances(L, b.pos));
  const lo = want.minPushes ?? 1, hi = want.maxPushes ?? 1e9;
  const seenCfg = new Set(), cands = [];
  for (let i = 1; i < G.count; i++) {
    const depth = G.depth[i];
    if (depth > hi) break;
    const boxes = S.boxesOf(i);
    const key = boxes.map((b) => b.pos * 4 + b.col).join(',');
    if (seenCfg.has(key)) continue;
    seenCfg.add(key);
    if (depth < lo) continue;
    let ok = boxes.length > 0, moved = 0;
    for (const b of boxes) {
      if (L.kind[b.pos] !== 0 || L.paint[b.pos]) { ok = false; break; }
      if (b.pos === L.start.p && b.col !== 0) { ok = false; break; }
      const sc = startAt.get(b.pos);
      if (sc === undefined) moved++;
      else if (sc !== 0 || b.col !== 0) { ok = false; break; }
    }
    if (!ok || moved < Math.min(boxes.length, 2) || moved < boxes.length - 1) continue;
    let dp = new Map([[0, 0]]);
    for (const b of boxes) {
      const next = new Map();
      for (const [mask, cost] of dp) {
        for (let s = 0; s < startBoxes.length; s++) {
          if (mask & (1 << s) || (!L.mech.includes('paint') && startBoxes[s].col !== b.col)) continue;
          const d = dists[s][b.pos];
          if (d === 0xffff) continue;
          const m = mask | (1 << s);
          if (!next.has(m) || next.get(m) > cost + d) next.set(m, cost + d);
        }
      }
      dp = next;
    }
    if (!dp.size) continue;
    const detour = depth - Math.min(...dp.values());
    cands.push({ i, depth, detour, boxes, rank: (want.prefer === 'plain' ? -detour : 2 * detour + depth * 0.5) + rng() * 2 });
  }
  cands.sort((a, b) => b.rank - a.rank);
  return cands.slice(0, count).map((c) => {
    const g = rows.map((r) => r.split(''));
    for (const b of c.boxes) {
      const x = b.pos % w, y = (b.pos / w) | 0;
      g[y][x] = g[y][x] === '$' ? '*' : g[y][x] === '@' ? '+' : '.abc'[b.col];
    }
    return { rows: g.map((r) => r.join('')), pushes: c.depth, detour: c.detour };
  });
}

// ----- reference generateLevel: rates (and solves) every proposal -----
function refGenerateLevel(params, opts) {
  const p = { ...DEFAULTS, ...params };
  const rng = makeRng(opts.seed);
  const sc = SIZE_CFG[p.size];
  const target = opts.target ?? targetTier(rng, p.difficulty);
  const seen = new Set();
  let best = null, tries = 0;
  while (!(best?.exact)) {
    if (tries === opts.maxTries) break;
    tries++;
    const cfg = configFor(rng, p, target);
    const base = layout(rng, cfg);
    if (!base) continue;
    for (const prop of proposeGoals(rng, base, WANT[target - 1], { count: 2, maxStates: sc.maxStates })) {
      let rows = cfg.mech.includes('sticky') ? stickyRows(rng, prop.rows, sc.maxStates * 8) : prop.rows;
      if (rows && cfg.mech.includes('exit')) rows = exitRows(rng, rows, sc.maxStates * 8);
      if (!rows) continue;
      const key = rows.join('\n');
      if (seen.has(key)) continue;
      seen.add(key);
      const r = rate(rows, sc.maxStates * 2);
      if (!r || r.par < 3) continue;
      if (r.feat.some((m) => m !== 'color' && !r.used.includes(m))) continue;
      if (p.feats.some((f) => !r.used.includes(f))) continue;
      if (decorative(r, sc.maxStates * 2)) continue;
      const dist = Math.abs(r.tier - target);
      const exact = p.difficulty === 'mixed' ? r.tier >= target && r.tier <= target + 1 : dist === 0;
      if (!best || dist < best.dist || (dist === best.dist && target >= 3 && r.score > best.score)) best = { ...r, dist, exact };
      if (exact) break;
    }
  }
  if (!best) return null;
  const { dist, feat, measures, ...out } = best;
  return { ...out, tries };
}

// proposeGoals on rooms of every size, for every target tier
const rooms = arg('rooms', 300);
let compared = 0;
for (let t = 0; t < rooms; t++) {
  const rng = makeRng(1000 + t), size = ['small', 'medium', 'large'][t % 3], tier = 1 + (t % 5);
  const base = layout(rng, configFor(rng, { size, feats: [] }, tier));
  if (!base) continue;
  const opts = { count: 3, maxStates: SIZE_CFG[size].maxStates };
  const a = JSON.stringify(proposeGoals(makeRng(t), base, WANT[tier - 1], opts));
  const b = JSON.stringify(refProposeGoals(makeRng(t), base, WANT[tier - 1], opts));
  compared++;
  if (a !== b) fail(`proposeGoals differs for room ${t} (tier ${tier}):\n${base.join('\n')}`);
}
console.log(`proposeGoals: ${compared} rooms compared`);

// generateLevel with a fixed number of tries
const runs = arg('levels', 40);
const FEATS = [[], ['color'], ['door'], ['ice', 'hole'], ['arrow'], ['tele'], ['fence'], ['sticky'], ['laser'], ['invdoor'], ['alldoor'], ['paint'], ['key'], ['exit'], ['belt'], ['deflect'], ['btele'], ['crumble'], ['latch'], ['pull']];
for (let k = 0; k < runs; k++) {
  const params = { size: ['small', 'medium'][k % 2], difficulty: ['mixed', 'easy', 'medium', 'hard', 'expert', 'master'][k % 6], feats: FEATS[k % FEATS.length] };
  const opts = { seed: 500 + k, maxTries: 6 };
  const a = JSON.stringify(generateLevel(params, { ...opts, budgetMs: Infinity }));
  const b = JSON.stringify(refGenerateLevel(params, opts));
  if (a !== b) fail(`generateLevel differs for ${JSON.stringify(params)} seed ${opts.seed}:\n${a}\n${b}`);
}
console.log(`generateLevel: ${runs} runs compared`);

// a room size from the level editor: every level found fits in it
let fitted = 0;
for (const [k, [w, h]] of [[6, 6], [9, 7], [7, 11], [16, 12], [24, 20]].entries()) {
  const level = generateLevel({ difficulty: 'mixed', feats: FEATS[k], w, h }, { seed: 900 + k, maxTries: 30, budgetMs: Infinity });
  if (!level) continue;
  fitted++;
  if (level.rows.length > h || level.rows.some((r) => r.length > w)) fail(`a level for a ${w} x ${h} room is bigger:\n${level.rows.join('\n')}`);
}
if (!fitted) fail('no level found for any fixed room size');
console.log(`fixed room sizes: ${fitted} levels checked`);
console.log(bad ? `${bad} failed` : 'all equal');
process.exit(bad ? 1 : 0);
