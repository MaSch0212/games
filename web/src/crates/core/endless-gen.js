// Endless-mode level generation (runs in a web worker, see endless-worker.js; also usable from Node).
// Picks a target difficulty, then builds rooms and chooses goals (generator.js) until a level uses the requested
// features and is rated at the target difficulty. After the time budget the closest level found is returned.
import { parseLevel, step, stateKey } from './engine.js';
import { makeRng, randInt, layout, proposeGoals, stickify } from './generator.js';
import { solve, measure } from './analyze.js';
import { classify } from './classify.js';

export const SIZES = ['small', 'medium', 'large', 'xlarge'];
export const FEATURES = ['color', 'ice', 'arrow', 'fence', 'sticky', 'tele', 'hole', 'door', 'invdoor', 'alldoor', 'laser', 'paint', 'key', 'exit', 'belt', 'deflect', 'btele', 'crumble', 'latch', 'pull'];
export const DIFFICULTIES = ['mixed', 'easy', 'medium', 'hard', 'expert', 'master']; // 'mixed' prefers hard to master
export const DEFAULTS = { size: 'medium', difficulty: 'mixed', feats: [] };

export const SIZE_CFG = {
  small: { w: [7, 8], h: [6, 8], boxes: [2, 3], maxStates: 30000 },
  medium: { w: [8, 10], h: [7, 9], boxes: [3, 4], maxStates: 50000 },
  large: { w: [10, 12], h: [9, 11], boxes: [4, 5], maxStates: 70000 },
  xlarge: { w: [12, 14], h: [10, 12], boxes: [4, 5], maxStates: 150000 },
};
// what to look for in the push graph for each target tier (Easy..Master)
export const WANT = [
  { minPushes: 2, maxPushes: 6, prefer: 'plain' },
  { minPushes: 5, maxPushes: 14, prefer: 'plain' },
  { minPushes: 9, maxPushes: 26, prefer: 'tricky' },
  { minPushes: 14, prefer: 'tricky' },
  { minPushes: 20, prefer: 'tricky' },
];
// chance for each target tier (Easy..Master) when difficulty is "mixed"
const MIXED = [0.04, 0.08, 0.3, 0.33, 0.25];
const pick = (rng, a) => a[Math.floor(rng() * a.length)];

export function targetTier(rng, difficulty) {
  const i = DIFFICULTIES.indexOf(difficulty);
  if (i > 0) return i; // easy = 1 ... master = 5
  let r = rng();
  for (let t = 0; t < MIXED.length; t++) { r -= MIXED[t]; if (r < 0) return t + 1; }
  return 5;
}

// The size class whose rooms are closest to a w x h room (with walls), for its box counts and solver limits.
export function sizeFor(w, h) {
  const area = w * h;
  return area <= 60 ? 'small' : area <= 90 ? 'medium' : area <= 125 ? 'large' : 'xlarge';
}

// params.w and params.h (optional, from the level editor): build in exactly that room (walls included) instead of a
// room of a random size from params.size. The level found may be smaller: the generator trims unused walls.
// params.boxes (optional, the daily Sunday room): exactly that many boxes instead of the size's number.
// No feats: a random mix of features, or with params.mix === false none at all (the editor's Generate).
// params.allow (Endless Options, "Surprise me"): the random mix draws from these alone; without it, or with all of them, it is as ever.
// params.pick ("Only my pick"): one to three of these at random; an empty list gives plain rooms.
export function configFor(rng, { size, feats, mix = undefined, allow = undefined, pick: own = undefined, w: fixedW, h: fixedH, boxes: fixedBoxes }, target = 3) {
  const sc = SIZE_CFG[fixedW && fixedH ? sizeFor(fixedW, fixedH) : size] ?? SIZE_CFG.medium;
  // easy levels: fewer boxes and a smaller room; hard ones use what the size allows
  const boxes = fixedBoxes || (target <= 1 ? randInt(rng, 1, 2) : target === 2 ? randInt(rng, 2, sc.boxes[0]) : pick(rng, sc.boxes) + (target === 5 && rng() < 0.3 ? 1 : 0));
  let mech, colors;
  if (own) {
    const left = own.slice(), drawn = [];
    for (let n = Math.min(own.length, pick(rng, [1, 1, 2, 2, 3])); n > 0; n--) drawn.push(...left.splice(Math.floor(rng() * left.length), 1));
    mech = drawn.filter((f) => f !== 'color');
    colors = drawn.includes('color') ? randInt(rng, 2, Math.min(3, Math.max(2, boxes))) : 0;
  } else if (feats.length) {
    mech = feats.filter((f) => f !== 'color');
    colors = feats.includes('color') ? randInt(rng, 2, Math.min(3, Math.max(2, boxes))) : 0;
  } else if (mix === false) {
    mech = [];
    colors = 0;
  } else {
    const pool = ['ice', 'ice', 'arrow', 'arrow', 'hole', 'hole', 'door', 'door', 'door', 'tele', 'fence', 'fence', 'sticky', 'laser', 'laser', 'invdoor', 'alldoor', 'paint', 'paint', 'key', 'key', 'exit', 'exit', 'belt', 'belt', 'deflect', 'deflect', 'btele', 'btele', 'crumble', 'crumble', 'latch', 'latch', 'pull', 'pull'].filter((m) => !allow || allow.includes(m));
    mech = [];
    const n = pick(rng, [0, 0, 1, 1, 1, 2, 2, 3]);
    for (let tries = 0; pool.length && tries < 20 && mech.length < n; tries++) { const m = pick(rng, pool); if (!mech.includes(m)) mech.push(m); }
    colors = boxes >= 2 && rng() < 0.3 && (!allow || allow.includes('color')) ? randInt(rng, 2, Math.min(3, boxes)) : 0;
  }
  const shrink = target <= 2 ? 1 : 0;
  return {
    w: fixedW || Math.max(6, randInt(rng, sc.w[0], sc.w[1]) - shrink), h: fixedH || Math.max(6, randInt(rng, sc.h[0], sc.h[1]) - shrink),
    boxes: colors ? Math.max(2, boxes) : boxes, mech, colors,
    // a big fixed room is not filled up: more floor makes levels the solver cannot rate in time, so it gets about the
    // floor an xlarge room has, spread over the room
    fill: Math.min(0.5 + rng() * 0.25, fixedW && fixedH ? (70 + rng() * 20) / ((fixedW - 2) * (fixedH - 2)) : 1),
  };
}

// The mechanics a solution uses when it uses every special tile on the map (and 'color' when the targets have more than
// one colour). A solution cannot use any others, so this is `used` for every level generateLevel accepts.
export function fullUse(L) {
  const used = L.mech.filter((m) => m !== 'color');
  if (L.mech.includes('color') && new Set(L.targets.map((t) => t.col)).size > 1) used.push('color');
  return used;
}

// What a level becomes without one mechanic (to see whether the mechanic matters). Takes and returns one row.
export const STRIP = {
  ice: (r) => r.replace(/~/g, ' '),
  arrow: (r) => r.replace(/[\^v<>]/g, ' '),
  tele: (r) => r.replace(/[123]/g, ' '),
  door: (r) => r.replace(/[XYZ]/g, ' '), // the plates stay: without doors they are floor, with other doors they still count
  invdoor: (r) => r.replace(/[IJK]/g, ' '),
  alldoor: (r) => r.replace(/[EFG]/g, (c) => 'XYZ'['EFG'.indexOf(c)]), // without it: a door that one plate opens
  hole: (r) => r.replace(/O/g, ' '),
  fence: (r) => r.replace(/=/g, ' '),
  sticky: (r) => r.replace(/_/g, '.'),
  laser: (r) => r.replace(/[UDLR]/g, '#'),
  paint: (r) => r.replace(/[pqr]/g, ' '),
  key: (r) => r.replace(/[kH]/g, ' '), // without it: no keys and no locks
  exit: (r) => r.replace(/%/g, ' '),
  belt: (r) => r.replace(/[nswe]/g, ' '),
  deflect: (r) => r.replace(/[/\\]/g, ' '),
  btele: (r) => r.replace(/[456]/g, ' '),
  crumble: (r) => r.replace(/:/g, ' '),
  latch: (r) => r.replace(/[fgh]/g, (c) => 'xyz'['fgh'.indexOf(c)]), // without it: a plate that has to stay held
  pull: (r) => r.replace(/m/g, ' '),
  color: (r) => r.replace(/[ABC]/g, '$').replace(/[abc]/g, '.'),
};
// Mechanics that are easily on the map without changing anything: fences, sticky targets, inverted and every-plate doors,
// paint tiles (a box can be painted the colour another box has anyway), keys and locks (a lock in the way of nothing),
// exits (the player ends next to one anyway), belts (riding one only saves a step or two), deflectors (one beside the route turns nothing that matters)
// count as used whenever they are there, and a laser is used as soon as you walk in a shadow. A generated level only keeps them when the level
// without them has another solution: unsolvable, other pushes or fewer moves, not just more walking (matters()).
const PROVE = ['ice', 'arrow', 'tele', 'hole', 'door', 'fence', 'sticky', 'laser', 'invdoor', 'alldoor', 'paint', 'key', 'exit', 'belt', 'deflect', 'btele', 'crumble', 'latch', 'pull'];
// Does a mechanic matter, given the rating r of the level and r2 of the level without it (null: unsolvable)? It matters
// when the level without it cannot be solved, needs other pushes, or is solved in fewer moves (the mechanic is in the
// way). A mechanic that only saves walking (a belt or teleporter as a shortcut for the player) does not.
export function matters(r, r2) {
  return !r2 || r2.pushes !== r.pushes || r2.par < r.par;
}
export function decorative(r, maxStates) {
  for (const m of r.feat) {
    if (!PROVE.includes(m)) continue;
    if (m === 'exit') { if (exitDecorative(r.rows, maxStates)) return true; continue; }
    if (!matters(r, rate(r.rows.map(STRIP[m]), maxStates))) return true;
  }
  return false;
}

// The cells the player can reach from S by walking (no box moves), as a Set of stateKeys' player cells.
function walkable(L, S) {
  const seen = new Set([stateKey(S)]), cells = new Set([S.p]), queue = [S], boxes = S.bp.join();
  while (queue.length) {
    const T = queue.pop();
    for (let d = 0; d < 4; d++) {
      const n = step(L, T, d);
      if (!n || n.state.bp.join() !== boxes) continue; // walking only: no box moves
      const k = stateKey(n.state);
      if (!seen.has(k)) { seen.add(k); cells.add(n.state.p); queue.push(n.state); }
    }
  }
  return cells;
}

// Plays the best solution of rows: { L, S } with S the final state, or null when it cannot be solved.
function endState(rows, maxStates) {
  const L = parseLevel(rows);
  if (L.errors.length) return null;
  const r = solve(L, { maxStates });
  if (!r.solvable) return null;
  let S = L.start;
  for (const d of r.path) S = step(L, S, d).state;
  return { L, S };
}

// An exit is decorative when the best solution of the level without it ends where the player can still walk to an exit:
// then the exit only adds that walk. It matters when every box home is not enough, because the plan without it shuts the
// player away from the exits.
export function exitDecorative(rows, maxStates = 300000) {
  const e = endState(rows.map(STRIP.exit), maxStates * 4);
  if (!e) return false;
  const L = parseLevel(rows);
  for (const c of walkable(L, e.S)) if (L.exit[c]) return true;
  return false;
}

// Puts an exit into a level without one, or returns null: on a floor cell that the best solution leaves the player shut
// away from, so the exit always changes the plan (an exit anywhere else only adds a walk at the end).
export function exitRows(rng, rows, maxStates) {
  const e = endState(rows, maxStates);
  if (!e) return null;
  const { L, S } = e, reach = walkable(L, S), boxes = new Set(S.bp);
  const cells = [];
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === ' ' && !reach.has(y * L.w + x) && !boxes.has(y * L.w + x)) cells.push(y * L.w + x); });
  if (!cells.length) return null;
  const c = cells[randInt(rng, 0, cells.length - 1)], x = c % L.w, y = (c / L.w) | 0;
  return rows.map((r, i) => (i === y ? r.slice(0, x) + '%' + r.slice(x + 1) : r));
}

// Makes some targets of a solvable level sticky, or returns null. A sticky target only changes the best solution when
// that solution pushes a box off it again, so only such targets are picked (random ones are nearly always decorative).
export function stickyRows(rng, rows, maxStates) {
  const L = parseLevel(rows);
  if (L.errors.length) return null;
  const r = solve(L, { maxStates });
  if (!r.solvable) return null;
  const left = new Set();
  let S = L.start;
  for (const d of r.path) {
    const res = step(L, S, d);
    if (res.ev.box && L.target[res.ev.box.from] === 1) left.add(res.ev.box.from);
    S = res.state;
  }
  if (!left.size) return null;
  return stickify(rng, rows, (x, y) => left.has(y * L.w + x));
}

// Verifies and rates one finished level:
//   { rows, par, pushes, states, boxes, used, feat, measures, score, tier, label }   or null if it cannot be solved
// worth(rating): optional; called with the rating the level gets if its solution uses every special tile (fullUse),
// before solving it for par, the slower part. Returning false skips the level (rate returns null).
export function rate(rows, maxStates = 300000, worth) {
  const L = parseLevel(rows);
  if (L.errors.length) return null;
  const m = measure(L, { maxStates });
  if (!m || m.pushes < 1) return null;
  if (worth && !worth(classify(m, fullUse(L)))) return null;
  const r = solve(L, { maxStates: maxStates * 4 });
  if (!r.solvable) return null;
  const c = classify(m, r.used);
  return { rows, par: r.moves, pushes: m.pushes, states: m.states, boxes: m.boxes, used: r.used, feat: L.mech, measures: m, score: c.score, tier: c.tier, label: c.label };
}

// params: { size, difficulty, feats, mix?, allow?, pick?, w?, h?, boxes? } (all but the first three: see configFor), opts: { seed, target (1-5, else drawn from the seed), budgetMs, maxTries, shouldStop(), onProgress(tries) }
// (maxTries: stop after that many rooms, for repeatable benchmarks and tests)
// Returns { rows, par, pushes, states, boxes, used, score, tier, label, exact, tries } or null when stopped early.
export function generateLevel(params, opts = {}) {
  const p = { ...DEFAULTS, ...params };
  const rng = makeRng(opts.seed ?? (Math.random() * 2 ** 32) >>> 0);
  const budget = opts.budgetMs ?? 7000;
  const sc = SIZE_CFG[p.w && p.h ? sizeFor(p.w, p.h) : p.size] ?? SIZE_CFG.medium;
  const target = opts.target ?? targetTier(rng, p.difficulty);
  const t0 = Date.now();
  const seen = new Set();
  let best = null, tries = 0;
  const distance = (tier) => Math.abs(tier - target);
  const isExact = (tier) => (p.difficulty === 'mixed' ? tier >= target && tier <= target + 1 : tier === target);
  const better = (tier, score) => !best || distance(tier) < best.dist || (distance(tier) === best.dist && target >= 3 && score > best.score);
  // A level is only kept when its solution uses every special tile, so its rating is known before it is solved for par:
  // levels that would neither be better than the best so far nor hit the target are not solved at all.
  const worth = (c) => better(c.tier, c.score) || isExact(c.tier);
  while (!(best?.exact) && (Date.now() - t0 < budget || !best)) {
    if (opts.shouldStop?.()) return null;
    if (Date.now() - t0 > budget * 3) break; // never hang when nothing valid shows up
    if (tries === opts.maxTries) break;
    tries++;
    if (tries % 5 === 0) opts.onProgress?.(tries);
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
      const r = rate(rows, sc.maxStates * 2, worth);
      if (!r || r.par < 3) continue;
      // the requested features, and every special tile on the map, must really be used by the solution
      if (r.feat.some((m) => m !== 'color' && !r.used.includes(m))) continue;
      if (p.feats.some((f) => !r.used.includes(f))) continue;
      // (a pick that a level of this difficulty cannot use: after most of the time a plain one will do)
      if (p.pick?.length && !p.pick.some((f) => r.used.includes(f)) && Date.now() - t0 < budget * 0.7) continue;
      if (decorative(r, sc.maxStates * 2)) continue;
      const exact = isExact(r.tier);
      if (better(r.tier, r.score)) best = { ...r, dist: distance(r.tier), exact };
      if (exact) break;
    }
  }
  if (!best) return null;
  const { dist, feat, measures, ...out } = best;
  return { ...out, tries };
}
