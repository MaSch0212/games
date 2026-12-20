// Level verifier and measurements for the difficulty classifier.
//   solve()    the shortest solution in moves ("par", shown to players as "best possible") and the mechanics it uses
//   measure()  what makes the level hard for a person (see classify.js for how the numbers become a difficulty)
import { step, isWon, K } from './engine.js';
import { search } from './solver.js';
import { Search, compile } from './fast.js';

const INF = 0xffff;

// Plays a solution (direction indices) in the real engine: { won, pushes, used, boxes, filled } or null if a move is illegal.
//   used   which mechanics the solution actually uses
//   boxes  for every push the cell the box left and the cell it ended on
//   filled the holes that were filled
export function trace(L, path, start = L.start) {
  let S = start, pushes = 0;
  const used = new Set(), boxes = [];
  for (const di of path) {
    const r = step(L, S, di);
    if (!r) return null;
    const ev = r.ev;
    if (ev.push) { pushes++; boxes.push([ev.box.from, ev.box.to]); }
    if (ev.slide) used.add('ice');
    if (ev.arrow) used.add('arrow');
    if (ev.fill && L.kind[ev.box.to] === K.HOLE) used.add('hole'); // a box filling crumbled floor counts for crumble
    for (const e of ev.carried ?? []) if (e.consumed && L.kind[e.to] === K.HOLE) used.add('hole'); // carried on by a belt
    if (ev.door) used.add('door');
    if (ev.invdoor) used.add('invdoor');
    if (ev.alldoor) used.add('alldoor');
    if (ev.teleport) used.add('tele');
    if (ev.sticky) used.add('sticky');
    if (ev.laser) used.add('laser');
    if (ev.paint) used.add('paint');
    if (ev.key || ev.lock) used.add('key');
    if (ev.belt) used.add('belt');
    if (ev.deflect) used.add('deflect');
    if (ev.btele) used.add('btele');
    if (ev.crumble) used.add('crumble');
    if (ev.latch) used.add('latch');
    if (ev.pull) used.add('pull');
    S = r.state;
  }
  if (L.mech.includes('color') && new Set(L.targets.map((t) => t.col)).size > 1) used.add('color');
  if (L.mech.includes('fence')) used.add('fence'); // a fence works by keeping boxes out, whether or not you cross it
  // inverted and every-plate doors can work by staying shut, whether or not anything passes them
  if (L.mech.includes('invdoor')) used.add('invdoor');
  if (L.mech.includes('alldoor')) used.add('alldoor');
  if (L.mech.includes('exit')) used.add('exit'); // the exit changes the goal itself
  return { won: isWon(L, S), pushes, used: [...used], boxes, filled: S.fl };
}

// Returns { solvable, exhausted, moves, pushes, states, path, used }. Every solution is checked against the engine.
export function solve(L, { maxStates = 2000000, mode = 'moves' } = {}) {
  const r = search(L, L.start, { mode, maxStates });
  if (!r.solvable) return r;
  const t = trace(L, r.path);
  if (!t?.won || t.pushes !== r.pushes) throw new Error('solver and engine disagree on a solution');
  return { ...r, used: t.used };
}

// Replays a solution (array of direction indices) and returns true if it solves the level.
export function replay(L, path) {
  return trace(L, path)?.won === true;
}

// Lower bound on the pushes a level needs if the boxes did not get in each other's way:
// the cheapest way to give every target its own box (min-cost assignment over single-box push distances).
export function assignmentBound(L, S = L.start) {
  const { tdist } = compile(L), nB = S.bp.length, targets = L.targets;
  const paint = L.mech.includes('paint'); // a box can be painted on its way: any box may serve any target
  if (nB > 14) { // too many boxes for the exact assignment: nearest box per target
    let sum = 0;
    targets.forEach((t, ti) => { sum += Math.min(...S.bp.map((c, b) => (paint || S.bc[b] === t.col ? tdist[ti][c] : INF))); });
    return sum;
  }
  let dp = new Map([[0, 0]]);
  targets.forEach((t, ti) => {
    const next = new Map();
    for (const [mask, cost] of dp) {
      for (let b = 0; b < nB; b++) {
        if (mask & (1 << b) || (!paint && S.bc[b] !== t.col)) continue;
        const d = tdist[ti][S.bp[b]];
        if (d === INF) continue;
        const m = mask | (1 << b);
        if (!next.has(m) || next.get(m) > cost + d) next.set(m, cost + d);
      }
    }
    dp = next;
  });
  return dp.size ? Math.min(...dp.values()) : Infinity;
}

// Pushes it takes at least to fill the given holes (each by the box nearest to it at the start). Filling a hole is
// honest work, not a trick, so it does not count as a detour.
function fillBound(L, filled) {
  const { holes, hdist } = compile(L);
  let sum = 0;
  for (const cell of filled) sum += Math.max(1, Math.min(...L.start.bp.map((c) => hdist[holes.indexOf(cell)][c])));
  return sum;
}

// Measures a level. Returns null when it is not solvable (or too big to tell), else
//   pushes     fewest pushes that solve it
//   sessions   fewest "box sessions" among those solutions: a session is a run of pushes on the same box
//   detour     pushes beyond the assignment bound (and beyond what filling the holes takes): forced by boxes blocking
//              each other, parking and fetching
//   greedy     positions a greedy "push every box towards its target" search looks at before it finds a solution
//   traps      along the solution: share of the available pushes that lose the level without it being obvious
//   lost       share of all reachable, not obviously lost positions that are lost anyway
//   states     reachable positions (pushes only), boxes, exact (false = level too big, traps and lost are estimates)
// measure() for levels with keys: remaining pushes where item steps cost nothing (0-1 breadth-first search backwards
// from the won nodes). Fills left and queue like the plain breadth-first search does and returns the queue's length;
// among nodes with the same remaining pushes, those with more items taken come first (item steps lead to them).
// Fills taken (items taken per node) and ord (the order the search settled the nodes in): a free step that takes no
// item (one that sets a belt going) can lead back round to where it started, so it only counts as a way on when it
// leads to a node settled earlier.
function pushesLeftWithItems(S, G, left, queue, taken, ord) {
  const { count, expanded, edgeStart, edgeTo, edgeItem } = G, ne = edgeTo.length;
  const rstart = new Int32Array(count + 1), rfrom = new Int32Array(ne), redge = new Int32Array(ne);
  for (let e = 0; e < ne; e++) rstart[edgeTo[e] + 1]++;
  for (let i = 0; i < count; i++) rstart[i + 1] += rstart[i];
  const fillPos = rstart.slice(0, count);
  for (let i = 0; i < expanded; i++) for (let e = edgeStart[i]; e < edgeStart[i + 1]; e++) { const k = fillPos[edgeTo[e]]++; rfrom[k] = i; redge[k] = e; }
  const best = new Int32Array(count).fill(-1), dq = new Int32Array(2 * ne + 2 * count + 2);
  let dh = ne + count + 1, dt = dh, qt = 0;
  for (let i = 0; i < count; i++) if (S.won[i]) { best[i] = 0; dq[dt++] = i; }
  while (dh < dt) {
    const i = dq[dh++];
    if (left[i] >= 0) continue;
    left[i] = best[i]; ord[i] = qt; queue[qt++] = i;
    for (let k = rstart[i]; k < rstart[i + 1]; k++) {
      const j = rfrom[k], w = edgeItem[redge[k]] ? 0 : 1, b = left[i] + w;
      if (left[j] >= 0 || (best[j] >= 0 && best[j] <= b)) continue;
      best[j] = b;
      if (w === 0) dq[--dh] = j; else dq[dt++] = j;
    }
  }
  const { pool, R, I0, K0 } = S;
  for (let i = 0; i < count; i++) for (let k = I0; k < K0; k++) for (let v = pool[i * R + k]; v; v &= v - 1) taken[i]++;
  queue.set(Array.from(queue.subarray(0, qt)).sort((a, b) => left[a] - left[b] || taken[b] - taken[a]));
  return qt;
}

export function measure(L, { maxStates = 300000, greedyCap = 20000 } = {}) {
  const S = new Search(L, L.start);
  if (S.startDead) return null;
  const G = S.explore({ maxStates });
  const { count, edgeStart, edgeTo, edgeFrom, edgeDest, edgeItem } = G;
  const bound = assignmentBound(L);
  const greedy = search(L, L.start, { mode: 'any', maxStates: greedyCap });
  const base = { boxes: L.start.bp.length, states: count, greedy: greedy.solvable ? greedy.expanded + 1 : greedyCap };

  // remaining pushes for every node, backwards from the won nodes; queue holds the nodes in order of increasing remaining pushes
  const expanded = G.expanded, ne = edgeTo.length;
  const rstart = new Int32Array(count + 1), rfrom = new Int32Array(ne);
  for (let e = 0; e < ne; e++) rstart[edgeTo[e] + 1]++;
  for (let i = 0; i < count; i++) rstart[i + 1] += rstart[i];
  const fillPos = rstart.slice(0, count);
  for (let i = 0; i < expanded; i++) for (let e = edgeStart[i]; e < edgeStart[i + 1]; e++) rfrom[fillPos[edgeTo[e]]++] = i;
  const left = new Int32Array(count).fill(-1);
  const queue = new Int32Array(count);
  let qt = 0;
  if (edgeItem === null) {
    for (let i = 0; i < count; i++) if (S.won[i]) { left[i] = 0; queue[qt++] = i; }
    for (let qh = 0; qh < qt; qh++) {
      const i = queue[qh];
      for (let k = rstart[i]; k < rstart[i + 1]; k++) { const j = rfrom[k]; if (left[j] < 0) { left[j] = left[i] + 1; queue[qt++] = j; } }
    }
  }
  const items = edgeItem !== null, taken = items ? new Int32Array(count) : null, ord = items ? new Int32Array(count) : null;
  if (items) qt = pushesLeftWithItems(S, G, left, queue, taken, ord);

  if (left[S.root] < 0) {
    if (G.complete) return null;
    return measureBig(L, base, bound, maxStates);
  }
  const pushes = left[S.root];
  if (pushes === 0) return { ...base, pushes: 0, sessions: 0, detour: 0, traps: 0, lost: 0, exact: true };

  // fewest box sessions over all push-optimal solutions: rest[e] = further box changes after taking edge e
  const rest = new Int32Array(ne);
  // a box session ends where another box is pushed (item steps are no pushes: a push after one starts a new session)
  const optimal = (i, e) => {
    const t = edgeTo[e];
    if (!items || !edgeItem[e]) return left[t] === left[i] - 1;
    return left[t] === left[i] && (taken[t] > taken[i] || ord[t] < ord[i]);
  };
  for (let q = 0; q < qt; q++) { // nodes in order of increasing remaining pushes, so the edges out of a target are done first
    const i = queue[q];
    if (i >= expanded) continue;
    for (let e = edgeStart[i]; e < edgeStart[i + 1]; e++) {
      if (!optimal(i, e)) continue;
      const t = edgeTo[e];
      let best = left[t] === 0 ? 0 : 1 << 30;
      if (t < expanded) for (let f = edgeStart[t]; f < edgeStart[t + 1]; f++) if (optimal(t, f)) best = Math.min(best, rest[f] + ((items && edgeItem[f]) || edgeFrom[f] === edgeDest[e] ? 0 : 1));
      rest[e] = best;
    }
  }
  // walk one such solution and look at the pushes it could have made instead
  let sessions = 0, trapSum = 0, steps = 0, end = S.root;
  for (let i = S.root, last = -1; left[i] > 0; end = i) {
    let pick = -1, cost = 1 << 30, total = 0, dead = 0;
    const seenTo = new Set();
    for (let e = edgeStart[i]; e < edgeStart[i + 1]; e++) {
      const t = edgeTo[e];
      if (!seenTo.has(t)) { seenTo.add(t); total++; if (left[t] < 0) dead++; }
      if (!optimal(i, e)) continue;
      const c = rest[e] + ((items && edgeItem[e]) || edgeFrom[e] === last ? 0 : 1);
      if (c < cost) { cost = c; pick = e; }
    }
    if (i === S.root) sessions = cost;
    trapSum += dead / total; steps++;
    last = edgeDest[pick];
    i = edgeTo[pick];
  }
  if (!G.complete) { // nodes past the cap are unknown, so "lost" cannot be counted: estimate by sampling instead
    const big = measureBig(L, base, bound, maxStates, { pushes, sessions });
    return big;
  }
  let lost = 0;
  for (let i = 0; i < count; i++) if (left[i] < 0) lost++;
  const detour = Math.max(0, pushes - bound - fillBound(L, S.stateOf(end).fl));
  return { ...base, pushes, sessions, detour, traps: trapSum / steps, lost: lost / count, exact: true };
}

// Levels whose push graph does not fit: solve for pushes, then test the positions next to the solution one by one.
function measureBig(L, base, bound, maxStates, known = {}) {
  const r = search(L, L.start, { mode: 'pushes', maxStates: maxStates * 10 });
  const sol = r.solvable ? r : search(L, L.start, { mode: 'any', maxStates: maxStates * 10 });
  if (!sol.solvable) return null;
  const t = trace(L, sol.path);
  let sessions = 0;
  t.boxes.forEach(([from], k) => { if (k === 0 || t.boxes[k - 1][1] !== from) sessions++; });
  // sample positions along the solution: which of the pushes available there lose the level?
  const states = [L.start];
  for (const di of sol.path) { const s = step(L, states[states.length - 1], di); if (s.ev.push) states.push(s.state); else states[states.length - 1] = s.state; }
  const every = Math.max(1, Math.ceil(states.length / 20));
  let trapSum = 0, steps = 0;
  for (let k = 0; k < states.length - 1; k += every) {
    const P = new Search(L, states[k], { exact: true });
    P.load(P.root);
    const np = P.walk(states[k].p);
    const kids = new Map();
    for (let j = 0; j < np; j++) { const id = P.tryPush(P.pushQ[j], P.pushD[j], P.pushN[j]); if (id >= 0) kids.set(id, P.stateOf(id)); }
    let dead = 0;
    for (const st of kids.values()) { const c = search(L, st, { mode: 'any', maxStates: 15000 }); if (!c.solvable && c.exhausted) dead++; }
    if (kids.size) { trapSum += dead / kids.size; steps++; }
  }
  const traps = steps ? trapSum / steps : 0;
  const pushes = known.pushes ?? sol.pushes;
  return { ...base, pushes, sessions: known.sessions ?? sessions, detour: Math.max(0, pushes - bound - fillBound(L, t.filled)), traps, lost: traps, exact: false };
}
