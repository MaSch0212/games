// Fast Sokoban search core, shared by the verifier, the classifier, the generator and the game's stuck detection.
//
// The simple way to search (one player step per node) drowns in states: most of them only differ in where the player
// stands. This core searches push by push instead:
//   - a node is the situation right after a push: box positions, filled holes and the player position
//   - expanding a node floods the cells the player can walk to and tries every push available from there
//   - positions that are provably lost are never stored (see "dead positions" below)
//   - nodes live in flat typed arrays with an open-addressing hash table, not in objects and strings
// The rules are re-implemented here on precomputed tables. They must match engine.step() exactly; every solution is
// replayed through the engine by analyze.js, and tools/test/solver.test.mjs compares both on thousands of levels.
//
// Dead positions (pruned, each rule is sound even with spare boxes, coloured boxes and the special tiles):
//   - a box that can never reach a target of its colour (ignoring all other boxes) is useless,
//     as is a box that is frozen (immovable on both axes because of walls, fences and other frozen boxes, or stuck on a
//     sticky target) off its target
//   - the position is lost when a colour has fewer useful boxes than targets,
//     or when a frozen box blocks a target of another colour
// Keys and locks: picking up a key or opening a lock is an "item step", an edge of its own between two nodes (no push).
// It costs the walk to it plus one move in move-optimal search and nothing in push-optimal search.
// Crumbling floor is a hole (holes) and an item (items): stepping onto it is an item step that marks it crumbled
// right away (the player can only go on by leaving it); a box falling into it sets its hole bit.
// Latching switches are items too: the player stepping onto one (an item step) or a box ending a push on one latches
// it; doors count latched switches with the plates held by boxes (pb).
// Magnets are items; a pull (dragging the box behind the player one cell) is an edge like a push, while the player
// carries a magnet (one record word counts the pulls made). The push graph behind the distance bounds gets the pull
// moves as well, and the frozen-box rule is off in levels with magnets: a box against a wall can still be pulled away.
// Box teleporters: a push that ends on a pad moves the box on to the twin (tryPush); in the push graph behind the
// distance bounds a push onto a pad leads to the pad and to its twin.
// Conveyor belts carry like ice that sets its own direction, deflectors like ice that turns (ride(), and the box loop in
// tryPush). Belts keep running (engine.settle()): after a push, a pull or an item step, child() lets the belts carry on
// whatever they can (settleRun()), and a walking step that frees something on a belt (the player steps out of its way,
// or on or off a plate that opens its door) is an edge of its own, like an item step. So every node is settled. A box
// on a belt is never frozen, and the push distances let a belt carry a box for free.
// Lasers: a beam stops at boxes and shut doors and turns on deflectors (engine.parseLevel() traces it); lit(c) tells
// whether the player on c would stand in one, the plate under the player counted for the doors a beam crosses.
// Exits: with every box home the player must still walk to an exit. A node whose boxes are all home ("won" in the node
// store) is expanded like any other, and its walk to the nearest exit becomes a goal entry in the queue.
import { K, TURN } from './engine.js';

const INF = 0xffff;
const OPP = [1, 0, 3, 2]; // direction indices follow engine.DIR_LIST: up, down, left, right
const { WALL, HOLE, ICE, ARROW, DOOR, PLATE, TELE, FENCE, KEY, LOCK, BELT, DEFLECT, BTELE, CRUMB, LATCH, MAGNET } = K; // plain numbers: hot loops should not look them up on K
const cache = new WeakMap();

// Static tables for one level.
export function compile(L) {
  let C = cache.get(L);
  if (C) return C;
  const { w, h, n, kind, aux } = L;
  const nb = new Int32Array(n * 4).fill(-1);
  for (let i = 0; i < n; i++) {
    const x = i % w, y = (i / w) | 0;
    if (y > 0) nb[i * 4] = i - w;
    if (y < h - 1) nb[i * 4 + 1] = i + w;
    if (x > 0) nb[i * 4 + 2] = i - 1;
    if (x < w - 1) nb[i * 4 + 3] = i + 1;
  }
  const holes = [], items = [];
  const has = { ice: false, arrow: false, door: false, tele: false, fence: false, item: false, belt: false, deflect: false, pull: false };
  for (let i = 0; i < n; i++) {
    if (kind[i] === K.HOLE) holes.push(i);
    else if (kind[i] === K.CRUMB) { holes.push(i); has.item = true; items.push(i); } // a hole once crumbled (item bit), then filled or not (hole bit)
    else if (kind[i] === K.ICE) has.ice = true;
    else if (kind[i] === K.ARROW) has.arrow = true;
    else if (kind[i] === K.DOOR) has.door = true;
    else if (kind[i] === K.TELE) has.tele = true;
    else if (kind[i] === K.FENCE) has.fence = true;
    else if (kind[i] === K.BELT) has.belt = true;
    else if (kind[i] === K.DEFLECT) has.deflect = true;
    else if (kind[i] === K.KEY || kind[i] === K.LOCK || kind[i] === K.LATCH) { has.item = true; items.push(i); }
    else if (kind[i] === K.MAGNET) { has.item = true; has.pull = true; items.push(i); }
  }
  // Single-box pushes that could ever be possible: all doors open, every hole filled or not, a sliding box may stop early.
  // A box never enters a fence (the player may stand on one to push), and a box on a sticky target never moves again.
  // Used backwards from each target to get a lower bound on the pushes a box needs (INF = it can never get there).
  const rev = Array.from({ length: n }, () => []);
  for (let x = 0; x < n; x++) {
    if (kind[x] === K.WALL || kind[x] === K.FENCE || L.sticky[x]) continue;
    for (let di = 0; di < 4; di++) {
      const p = nb[x * 4 + OPP[di]];
      if (p < 0 || kind[p] === K.WALL) continue;
      if (kind[p] === K.ARROW && aux[p] !== di) continue;
      if (kind[p] === K.BELT && L.beltBack[p] === di) continue; // the player cannot step back where their belt comes from
      if (kind[x] === K.ARROW && aux[x] !== di) continue;
      for (let cur = x, d = di, steps = 0; steps <= n; steps++) { // belts cannot loop (parseLevel), steps is only a guard
        const c = nb[cur * 4 + d];
        if (c < 0 || kind[c] === K.WALL || kind[c] === K.FENCE || (kind[c] === K.ARROW && aux[c] !== d) || (kind[c] === K.BELT && aux[c] === OPP[d])) break;
        rev[c].push(x);
        if (kind[c] === K.BTELE && L.twin[c] >= 0) rev[L.twin[c]].push(x); // or on to the twin of a box teleporter
        cur = c;
        if (kind[c] === K.BELT) d = aux[c];
        else if (kind[c] === K.DEFLECT) d = TURN[aux[c]][d];
        else if (kind[c] !== K.ICE) break;
      }
    }
    if (has.pull) for (let di = 0; di < 4; di++) { // pulled one cell to y, the player stepping on from y to z
      const y = nb[x * 4 + di], z = y < 0 ? -1 : nb[y * 4 + di];
      if (z < 0 || kind[y] === K.WALL || kind[y] === K.FENCE || kind[z] === K.WALL) continue;
      if ((kind[x] === K.ARROW && aux[x] !== di) || (kind[y] === K.ARROW && aux[y] !== di) || (kind[z] === K.ARROW && aux[z] !== di) || (kind[y] === K.BELT && aux[y] === OPP[di])) continue;
      rev[y].push(x);
    }
  }
  // a box standing on a belt is carried on for free once its way is clear (rev0: as far as it could go, or less)
  const rev0 = Array.from({ length: n }, () => []);
  for (const x of L.belts) {
    for (let cur = x, d = aux[x], steps = 0; steps <= n; steps++) {
      const c = nb[cur * 4 + d];
      if (c < 0 || kind[c] === K.WALL || kind[c] === K.FENCE || (kind[c] === K.ARROW && aux[c] !== d) || (kind[c] === K.BELT && aux[c] === OPP[d])) break;
      rev0[c].push(x);
      if (kind[c] === K.BTELE && L.twin[c] >= 0) rev0[L.twin[c]].push(x);
      cur = c;
      if (kind[c] === K.BELT) d = aux[c];
      else if (kind[c] === K.DEFLECT) d = TURN[aux[c]][d];
      else if (kind[c] !== K.ICE) break;
    }
  }
  const distTo = (cell) => { // pushes, with free rides on belts: 0-1 breadth-first
    const d = new Uint16Array(n).fill(INF);
    const front = [], back = [cell]; // what costs nothing more is taken first
    let lo = 0;
    d[cell] = 0;
    while (front.length || lo < back.length) {
      const c = front.length ? front.pop() : back[lo++], dc = d[c];
      for (const x of rev0[c]) if (d[x] > dc) { d[x] = dc; front.push(x); }
      for (const x of rev[c]) if (d[x] > dc + 1) { d[x] = dc + 1; back.push(x); }
    }
    return d;
  };
  const tdist = L.targets.map((t) => distTo(t.pos));
  const hdist = holes.map(distTo); // pushes to get a box into each hole
  const reach = [0, 1, 2, 3].map((col) => {
    const r = new Uint8Array(n);
    L.targets.forEach((t, ti) => { if (t.col === col) for (let i = 0; i < n; i++) if (tdist[ti][i] !== INF) r[i] = 1; });
    return r;
  });
  // laser beams as flat lists: beamCells[beamStart[b] .. beamStart[b + 1]) are the cells of beam b, emitter first;
  // cover[coverStart[c] .. coverStart[c + 1]) holds for every beam crossing cell c the pair (start of the beam, c's index)
  const beamStart = [0], beamCells = [];
  for (const cells of L.beams) { beamCells.push(...cells); beamStart.push(beamCells.length); }
  const coverStart = new Int32Array(n + 1), coverList = [];
  for (let c = 0; c < n; c++) {
    coverStart[c] = coverList.length;
    if (!L.beamCell[c]) continue;
    for (let b = 0; b < L.beams.length; b++) for (let k = beamStart[b]; k < beamStart[b + 1]; k++) if (beamCells[k] === c) coverList.push(beamStart[b], k);
  }
  coverStart[n] = coverList.length;
  // doors a beam crosses (it passes them while they are open), and the plates and latching switches in beams (the
  // player standing there holds them down: whether that cell is lit depends on it)
  const beamDoors = L.beamDoors ? Uint8Array.from(L.kind, (k, i) => (k === DOOR && L.beamCell[i] ? 1 : 0)) : null;
  const beamPlates = [];
  if (beamDoors) for (let i = 0; i < n; i++) if ((kind[i] === PLATE || kind[i] === LATCH) && L.beamCell[i]) beamPlates.push(i);
  // plain cells: floor, plate or fence (no box ever stands on a fence) outside all beams, nothing decides about entering them and nothing happens there (walk() steps onto them
  // directly, everything else goes through move())
  const plain = new Uint8Array(n);
  for (let i = 0; i < n; i++) plain[i] = (kind[i] === K.FLOOR || kind[i] === PLATE || kind[i] === FENCE) && !L.beamCell[i] ? 1 : 0;
  // the neighbours of each cell that are not walls, in direction order: adj[adjStart[i] .. adjStart[i + 1]), as cell * 4 + direction
  const adjStart = new Int32Array(n + 1), adjList = [];
  for (let i = 0; i < n; i++) {
    adjStart[i] = adjList.length;
    if (kind[i] === WALL) continue;
    for (let di = 0; di < 4; di++) { const c = nb[i * 4 + di]; if (c >= 0 && kind[c] !== WALL) adjList.push(c * 4 + di); }
  }
  adjStart[n] = adjList.length;
  // the cells that are not walls, one bit mask per row (for area(); only used for levels up to 32 cells wide)
  const rowOpen = new Int32Array(h);
  if (w <= 32) for (let i = 0; i < n; i++) if (kind[i] !== WALL) rowOpen[(i / w) | 0] |= 1 << (i % w);
  const holeIndex = new Int16Array(n).fill(-1);
  holes.forEach((c, j) => { holeIndex[c] = j; });
  const itemIndex = new Int16Array(n).fill(-1);
  items.forEach((c, j) => { itemIndex[c] = j; });
  C = {
    L, n, w, h, rowOpen, nb, holes, belts: Int32Array.from(L.belts), holeIndex, items, itemIndex, has, tdist, hdist, reach, plain, adjStart, adj: Int32Array.from(adjList),
    tpos: Int32Array.from(L.targets, (t) => t.pos), tcol: Uint8Array.from(L.targets, (t) => t.col),
    sticky: L.mech.includes('sticky') ? L.sticky : null,
    exits: L.exits.length ? Int32Array.from(L.exits) : null,
    paint: L.mech.includes('paint') ? L.paint : null,
    reachAny: Uint8Array.from({ length: n }, (_, i) => reach[0][i] | reach[1][i] | reach[2][i] | reach[3][i]),
    slides: Uint8Array.from(L.kind, (k) => (k === K.ICE || k === K.BELT || k === K.DEFLECT ? 1 : 0)), // cells that carry the mover on
    laser: L.beams.length > 0, beamCell: L.beamCell, beamStart: Int32Array.from(beamStart), beamCells: Int32Array.from(beamCells),
    coverStart, coverList: Int32Array.from(coverList), beamDoors, beamPlates: Int32Array.from(beamPlates),
    symmetric: !has.ice && !has.arrow && !has.door && !has.tele && !has.item && !has.belt && !has.deflect, // walking is reversible: positions with the same reachable area are equal
    tcount: [0, 1, 2, 3].map((col) => L.targets.filter((t) => t.col === col).length),
  };
  cache.set(L, C);
  return C;
}

// One search from one start state { p, bp, bc, fl } (the engine's state format).
//   exact   keep the exact player position in every node (needed for move-optimal search); otherwise, where walking is
//           reversible, nodes that only differ in where the player stands inside the same area are merged
//   noGoal  ignore targets: nothing is won, nothing is dead (the generator explores this way before it places targets)
export class Search {
  constructor(L, start, { exact = false, noGoal = false } = {}) {
    const C = compile(L);
    this.C = C; this.L = L; this.noGoal = noGoal;
    // every field is created here, in the same order, so all searches share one object shape (engines optimise for that)
    this.pn = 0; this.exitAt = -1; this.isNew = false; this.exactPos = 0; this.boxTo = 0; this.tmpH = 0; this.tmpWon = 0;
    this.root = 0; this.startDead = false;
    this.laser = C.laser;
    this.fence = C.has.fence;
    this.carry = C.has.belt || C.has.deflect;
    this.belts = C.belts.length > 0; // belts keep running: see settleRun()
    this.plateSettle = this.belts && C.has.door; // the player on or off a plate may open a way for something on a belt
    this.front = new Int32Array(C.n); // walk(): stamp on the cells something on a belt waits to move on to
    this.log = []; this.logN = 0; this.keys0 = 0; this.pulls0 = 0; // settleRun(): undo log of the working arrays (array, index, old value)
    this.slides = C.slides;
    this.canon = !exact && C.symmetric;
    const n = C.n;
    // box slots: grouped by colour, sorted by cell inside a group, INF = swallowed by a hole. With paint tiles a box can
    // change colour, so all boxes form one group and the record holds their colours (2 bits per slot, CW words).
    this.paint = C.paint !== null;
    const order = start.bp.map((_, i) => i).sort((a, b) => (this.paint ? 0 : start.bc[a] - start.bc[b]) || start.bp[a] - start.bp[b]);
    this.nB = order.length;
    this.slotCol = Uint8Array.from(order, (i) => (this.paint ? 0 : start.bc[i]));
    this.gs = Int32Array.from(this.slotCol, (c) => this.slotCol.indexOf(c));
    this.ge = Int32Array.from(this.slotCol, (c) => this.slotCol.lastIndexOf(c) + 1);
    this.colLo = new Int32Array(4); this.colHi = new Int32Array(4); // the slots of colour c are colLo[c] .. colHi[c] - 1
    this.slotCol.forEach((c, k) => { this.colLo[c] = this.gs[k]; this.colHi[c] = this.ge[k]; });
    this.scol = Uint8Array.from(order, (i) => start.bc[i]); // colour of each slot in the working position
    this.ccol = new Uint8Array(this.nB);                     // tryPush: slot colours of the child
    this.HW = Math.max(1, Math.ceil(C.holes.length / 16));
    this.IW = Math.ceil(C.items.length / 16); // taken keys and opened locks, one bit each
    this.I0 = 1 + this.HW;
    this.CW = this.paint ? Math.ceil(this.nB / 8) : 0;
    this.P0 = this.I0 + this.IW;      // pulls made (only in levels with magnets)
    this.K0 = this.P0 + (C.has.pull ? 1 : 0); // first word that describes the boxes (colours, then cells)
    this.B0 = this.K0 + this.CW;
    this.R = this.B0 + this.nB;
    this.startP = start.p;
    // working position
    this.occ = new Uint8Array(n);      // colour + 1 of the box on a cell
    this.slotAt = new Int16Array(n);
    this.fill = new Uint8Array(n);     // 1 = hole has been filled
    this.pb = [0, 0, 0];               // plates of each letter held by a box, and latched switches
    this.items = C.has.item;
    this.gone = new Uint8Array(n);     // 1 = key taken / lock opened / floor crumbled / switch latched
    this.keys = 0;                     // keys carried
    this.pulls = 0;                    // pulls left (magnets taken - pulls made)
    this.npl = 0; this.pullQ = new Int32Array(n * 4); this.pullD = new Int8Array(n * 4); this.pullC = new Int32Array(n * 4); // pulls found by walk()
    this.cur = new Uint16Array(this.R).fill(INF);
    this.tmp = new Uint16Array(this.R);
    // player flood
    this.seen = new Int32Array(n); this.stamp = 0;
    this.dist = new Int32Array(n); this.prev = new Int32Array(n); this.prevDir = new Int8Array(n);
    this.queue = new Int32Array(n);
    this.pushQ = new Int32Array(n * 4); this.pushD = new Int8Array(n * 4); this.pushN = new Int32Array(n * 4); this.pushC = new Int32Array(n * 4);
    this.ni = 0; // item steps found by walk(): from itemQ in direction itemD onto itemR, itemC moves after the walk
    this.itemQ = new Int32Array(n * 4); this.itemD = new Int8Array(n * 4); this.itemR = new Int32Array(n * 4); this.itemC = new Int32Array(n * 4);
    this.cseen = new Int32Array(n); this.cstamp = 0; this.cqueue = new Int32Array(n);
    this.rows = new Int32Array(C.h); this.free = new Int32Array(C.h); // area(): reached and enterable cells per row
    this.fmark = new Uint8Array(n);
    // node store
    this.cap = 1024; this.count = 0;
    this.pool = new Uint16Array(this.cap * this.R);
    this.g = new Int32Array(this.cap); this.parent = new Int32Array(this.cap); this.pinfo = new Int32Array(this.cap);
    this.hv = new Uint16Array(this.cap); this.won = new Uint8Array(this.cap);
    this.RW = this.canon ? Math.ceil(n / 32) : 0; // per node: bit set of the cells the player can walk to (merged nodes only)
    this.region = new Uint32Array(this.cap * this.RW); this.tmpRegion = new Uint32Array(this.RW);
    this.tcap = 4096; this.table = new Int32Array(this.tcap).fill(-1);
    // start node
    const rec = this.tmp;
    rec.fill(0);
    rec[0] = start.p;
    start.fl.forEach((c) => { const j = C.holes.indexOf(c); if (j >= 0) rec[1 + (j >> 4)] |= 1 << (j & 15); });
    order.forEach((i, s) => { rec[this.B0 + s] = start.bp[i]; });
    if (this.paint) order.forEach((i, s) => { rec[this.K0 + (s >> 3)] |= start.bc[i] << ((s & 7) * 2); });
    for (const c of start.it ?? []) { const j = C.itemIndex[c]; if (j >= 0) rec[this.I0 + (j >> 4)] |= 1 << (j & 15); }
    if (C.has.pull) rec[this.P0] = start.pu ?? 0;
    if (L.kind[start.p] === CRUMB) { const j = C.itemIndex[start.p]; rec[this.I0 + (j >> 4)] |= 1 << (j & 15); } // crumbles as soon as the player moves
    this.setWorking(rec, 0);
    this.tmpH = this.heuristic();
    this.startDead = !noGoal && (this.tmpH < 0 || this.deadCheck(true, -1));
    if (this.tmpH < 0) this.tmpH = 0;
    this.tmpWon = this.isWon();
    this.root = this.intern(rec);
  }

  // ----- working position -----
  setWorking(buf, off) {
    const { occ, cur, B0, nB, R, slotAt, scol, fill, C } = this;
    for (let k = 0; k < nB; k++) { const c = cur[B0 + k]; if (c !== INF) occ[c] = 0; }
    for (let k = 0; k < R; k++) cur[k] = buf[off + k];
    if (this.paint) for (let k = 0; k < nB; k++) scol[k] = (cur[this.K0 + (k >> 3)] >> ((k & 7) * 2)) & 3;
    for (let k = 0; k < nB; k++) { const c = cur[B0 + k]; if (c !== INF) { occ[c] = scol[k] + 1; slotAt[c] = k; } }
    const holes = C.holes;
    for (let j = 0; j < holes.length; j++) fill[holes[j]] = (cur[1 + (j >> 4)] >> (j & 15)) & 1;
    if (this.items) {
      const items = C.items, kind = this.L.kind, gone = this.gone, I0 = this.I0;
      let keys = 0, pulls = C.has.pull ? -cur[this.P0] : 0;
      for (let j = 0; j < items.length; j++) {
        const c = items[j], g = (cur[I0 + (j >> 4)] >> (j & 15)) & 1;
        gone[c] = g;
        if (g) { keys += kind[c] === KEY ? 1 : kind[c] === LOCK ? -1 : 0; if (kind[c] === MAGNET) pulls++; }
      }
      this.keys = keys; this.pulls = pulls;
    }
    if (C.has.door) {
      const plates = this.L.plates, kind = this.L.kind;
      for (let id = 0; id < 3; id++) {
        let on = 0;
        for (const c of plates[id]) if (kind[c] === LATCH ? this.gone[c] : occ[c]) on++;
        this.pb[id] = on;
      }
    }
  }
  load(i) { this.setWorking(this.pool, i * this.R); }

  // May something enter cell c moving in direction di? q = where the player stood when the move started (it may hold a plate down).
  enter(c, di, isBox, q) {
    const { kind, aux } = this.L;
    switch (kind[c]) {
      case WALL: return false;
      case HOLE: return isBox || this.fill[c] === 1;
      case CRUMB: return isBox || this.gone[c] === 0 || this.fill[c] === 1;
      case DOOR: {
        const id = aux[c], on = this.pb[id] + (kind[q] === PLATE && aux[q] === id ? 1 : 0), m = this.L.dmode[c];
        return m === 0 ? on > 0 : m === 1 ? on === 0 : on === this.L.plates[id].length;
      }
      case ARROW: return aux[c] === di;
      case FENCE: return !isBox;
      case BELT: return !isBox || aux[c] !== OPP[di]; // a box cannot be pushed against a belt
      default: return !this.items || this.enterItem(c, isBox); // keys and locks stay out of the switch: it is hot
    }
  }
  enterItem(c, isBox) {
    const k = this.L.kind[c];
    if (k === KEY || k === MAGNET) return !isBox || this.gone[c] === 1;
    if (k === LOCK) return this.gone[c] === 1 || (!isBox && this.keys > 0);
    return true;
  }

  // Would the player standing on cell c be in a laser beam, in the working position? (Only called for levels with
  // lasers.) Beams stop at boxes and at shut doors; the player on c may hold a plate down (engine.inBeam()).
  lit(c) {
    const { beamCell, coverStart, coverList, beamCells, beamDoors } = this.C, occ = this.occ;
    if (beamCell[c] === 0) return false;
    if (beamDoors !== null && beamDoors[c] === 1 && !this.beamDoorOpen(c, c)) return false; // a shut door stops the beam there
    for (let j = coverStart[c], e = coverStart[c + 1]; j < e; j += 2) {
      let k = coverList[j];
      const end = coverList[j + 1];
      if (beamDoors === null) while (k < end && occ[beamCells[k]] === 0) k++;
      else for (; k < end; k++) { const x = beamCells[k]; if (occ[x] !== 0 || (beamDoors[x] === 1 && !this.beamDoorOpen(x, c))) break; }
      if (k === end) return true;
    }
    return false;
  }
  // Is door x open for a beam, the player on p (-1: on no plate), the boxes in occ? A box or the player on a latching
  // switch holds it like a plate (it latches at the end of that move).
  beamDoorOpen(x, p) {
    const { plates, kind, aux, dmode } = this.L, id = aux[x], occ = this.occ, gone = this.gone;
    let on = 0;
    for (const c of plates[id]) if (c === p || occ[c] !== 0 || (kind[c] === LATCH && gone[c] === 1)) on++;
    const m = dmode[x];
    return m === 0 ? on > 0 : m === 1 ? on === 0 : on === plates[id].length;
  }

  // One player step without pushing: the cell the player ends on, -1 if blocked, -2 if a box is in the way (this.pn = its cell).
  move(q, di) {
    const { kind, aux, twin } = this.L, { nb } = this.C, occ = this.occ;
    if (kind[q] === ARROW && aux[q] !== di) return -1;
    if (kind[q] === BELT && this.L.beltBack[q] === di) return -1; // no step back where the player's belt comes from
    const n = nb[q * 4 + di];
    if (n < 0 || !this.enter(n, di, false, q)) return -1;
    if (occ[n]) { this.pn = n; return -2; }
    const laser = this.laser;
    if (laser && this.lit(n)) return -1;
    let pos = n;
    if (this.slides[n] === 1) pos = this.ride(n, di, q);
    if (kind[pos] === TELE) { const t = twin[pos]; if (t >= 0 && !occ[t] && !(laser && this.lit(t))) pos = t; }
    return pos;
  }

  // The player slides on ice, rides belts and turns on deflectors from cell pos, moving in direction d: returns where they stop.
  ride(pos, d, q) {
    const { kind, aux } = this.L, nb = this.C.nb, occ = this.occ, laser = this.laser;
    for (let steps = 0; steps <= this.C.n; steps++) { // the limit is a guard: parseLevel rejects belts that loop
      const k = kind[pos];
      if (k === BELT) d = aux[pos];
      else if (k === DEFLECT) d = TURN[aux[pos]][d];
      else if (k !== ICE) return pos;
      const c = nb[pos * 4 + d];
      if (c < 0 || !this.enter(c, d, false, q) || occ[c] || (laser && this.lit(c))) return pos;
      pos = c;
    }
    return pos;
  }

  // Floods the player's walk from p; fills dist/prev/prevDir and the list of available pushes. Returns the number of pushes.
  // Walls are left out (compile's adjacency lists), a step from an ordinary cell onto a plain one is taken here directly,
  // the rest goes through move().
  walk(p) {
    const { seen, dist, prev, prevDir, queue, pushQ, pushD, pushN, pushC, occ } = this, { adj, adjStart, plain } = this.C, kind = this.L.kind;
    const stamp = ++this.stamp;
    let qh = 0, qt = 0, np = 0;
    this.ni = 0;
    queue[qt++] = p; seen[p] = stamp; dist[p] = 0;
    const belts = this.belts, front = this.front;
    if (belts) { // the cells boxes on belts wait to move on to: a player leaving one sets the box going
      const bc = this.C.belts, aux = this.L.aux, nb = this.C.nb;
      for (let k = 0; k < bc.length; k++) { const b = bc[k]; if (occ[b]) { const f = nb[b * 4 + aux[b]]; if (f >= 0) front[f] = stamp; } }
    }
    while (qh < qt) {
      const q = queue[qh++], d = dist[q], fromArrow = kind[q] === ARROW || kind[q] === BELT; // move() decides which ways lead off
      for (let a = adjStart[q], e = adjStart[q + 1]; a < e; a++) {
        let r;
        const c = adj[a] >> 2, di = adj[a] & 3;
        if (fromArrow || plain[c] === 0) { r = this.move(q, di); if (r >= 0 && this.items && this.itemStep(q, di, r, d)) continue; }
        else if (occ[c]) r = -2, this.pn = c;
        else r = c;
        if (belts && r >= 0 && (front[q] === stamp || (this.plateSettle && (kind[q] === PLATE || kind[r] === PLATE))) && this.settles(r)) {
          const ni = this.ni++; // a step that sets something going on a belt: an edge of its own, like an item step
          this.itemQ[ni] = q; this.itemD[ni] = di; this.itemR[ni] = r; this.itemC[ni] = d;
          continue;
        }
        if (r === -2) { pushQ[np] = q; pushD[np] = di; pushN[np] = this.pn; pushC[np] = d; np++; }
        else if (r >= 0 && seen[r] !== stamp) { seen[r] = stamp; dist[r] = d + 1; prev[r] = q; prevDir[r] = di; queue[qt++] = r; }
      }
    }
    this.npl = 0;
    if (this.pulls > 0) { // pulls: from any cell reached, away from a box right behind
      const nb = this.C.nb;
      for (let k = 0; k < qt; k++) {
        const q = queue[k];
        for (let di = 0; di < 4; di++) {
          const b = nb[q * 4 + OPP[di]], n = nb[q * 4 + di];
          if (b >= 0 && n >= 0 && occ[b] !== 0 && occ[n] === 0) { const j = this.npl++; this.pullQ[j] = q; this.pullD[j] = di; this.pullC[j] = dist[q]; }
        }
      }
    }
    return np;
  }
  // walk(): a move from q onto r that picks up a key, opens a lock or steps onto crumbling floor is an item step, not a
  // walk. Returns whether it is one. (Crumbling floor gets its bit right away: the player can only go on by leaving it.)
  itemStep(q, di, r, d) {
    const k = this.L.kind[r];
    if ((k !== KEY && k !== LOCK && k !== CRUMB && k !== LATCH && k !== MAGNET) || this.gone[r] === 1) return false;
    const ni = this.ni++;
    this.itemQ[ni] = q; this.itemD[ni] = di; this.itemR[ni] = r; this.itemC[ni] = d;
    return true;
  }

  // The area the player can walk to from p, as a bit set in tmpRegion; returns its smallest cell
  // (only used where walking is reversible). Floods whole rows at a time as bit masks; levels wider than 32 cells
  // take the cell by cell flood (areaByCell).
  // rec: the record of the working position (its box cells; holes are read from this.fill).
  area(p, rec) {
    const { w, h, rowOpen, holes } = this.C;
    if (w > 32) return this.areaByCell(p);
    const { rows, free, fill, tmpRegion, B0, R } = this;
    free.set(rowOpen);
    for (let j = 0; j < holes.length; j++) { const c = holes[j]; if (!fill[c]) free[(c / w) | 0] &= ~(1 << (c % w)); }
    for (let k = B0; k < R; k++) { const c = rec[k]; if (c !== INF) free[(c / w) | 0] &= ~(1 << (c % w)); }
    if (this.laser) { // lit cells (this.occ is the position of rec)
      const { beamStart, beamCells, beamDoors, beamPlates } = this.C, occ = this.occ;
      for (let b = 0; b + 1 < beamStart.length; b++) {
        for (let k = beamStart[b]; k < beamStart[b + 1]; k++) {
          const c = beamCells[k];
          if (occ[c] || (beamDoors !== null && beamDoors[c] === 1 && !this.beamDoorOpen(c, -1))) break;
          free[(c / w) | 0] &= ~(1 << (c % w));
        }
      }
      for (let j = 0; j < beamPlates.length; j++) { // the player on a plate holds it down, which can open or shut a door
        const c = beamPlates[j], bit = 1 << (c % w), y = (c / w) | 0;
        if (occ[c]) continue;
        if (this.lit(c)) free[y] &= ~bit; else free[y] |= bit;
      }
    }
    rows.fill(0);
    const py = (p / w) | 0, f0 = free[py];
    let r0 = 1 << (p - py * w);
    for (let prev = 0; prev !== r0;) { prev = r0; r0 |= ((r0 << 1) | (r0 >>> 1)) & f0; }
    rows[py] = r0;
    // spread up and down between rows and sideways inside each row until nothing changes
    for (let changed = true; changed;) {
      changed = false;
      for (let y = 0; y < h; y++) {
        const f = free[y];
        let r = rows[y];
        if (y > 0) r |= rows[y - 1] & f;
        if (y < h - 1) r |= rows[y + 1] & f;
        if (r === rows[y]) continue;
        for (let prev = 0; prev !== r;) { prev = r; r |= ((r << 1) | (r >>> 1)) & f; }
        rows[y] = r; changed = true;
      }
    }
    tmpRegion.fill(0);
    let min = -1;
    for (let y = 0; y < h; y++) {
      const r = rows[y];
      if (!r) continue;
      const base = y * w, word = base >> 5, sh = base & 31;
      if (min < 0) min = base + 31 - Math.clz32(r & -r);
      tmpRegion[word] |= r << sh;
      if (sh && sh + w > 32) tmpRegion[word + 1] |= r >>> (32 - sh);
    }
    return min;
  }
  areaByCell(p) {
    const { cseen, cqueue, occ, fill, tmpRegion } = this, { adj, adjStart } = this.C, { kind } = this.L;
    const stamp = ++this.cstamp;
    let qh = 0, qt = 0, min = p;
    tmpRegion.fill(0);
    cqueue[qt++] = p; cseen[p] = stamp; tmpRegion[p >> 5] |= 1 << (p & 31);
    while (qh < qt) {
      const q = cqueue[qh++];
      for (let a = adjStart[q], e = adjStart[q + 1]; a < e; a++) {
        const c = adj[a] >> 2;
        if (cseen[c] === stamp || occ[c] || (kind[c] === HOLE && !fill[c]) || (this.laser && this.lit(c))) continue;
        cseen[c] = stamp; cqueue[qt++] = c; tmpRegion[c >> 5] |= 1 << (c & 31);
        if (c < min) min = c;
      }
    }
    return min;
  }

  // Pushes the box on cell n in direction di, the player standing on q (working position = the parent node).
  // Returns the index of the child node (this.isNew, exactPos and boxTo describe it), or -1 if the push is blocked or dead.
  tryPush(q, di, n) {
    const { kind, twin } = this.L, { nb } = this.C, { occ, fill, tmp, B0 } = this;
    if (this.C.sticky !== null && this.C.sticky[n] === 1) return -1; // stuck on a sticky target
    let cur = n, consumed = false;
    if (this.carry) { // the same loop, with belts and deflectors turning the box
      for (let d = di, steps = 0; steps <= this.C.n; steps++) {
        const c = nb[cur * 4 + d];
        if (c < 0 || !this.enter(c, d, true, q) || occ[c]) break;
        cur = c;
        const k = kind[c];
        if ((k === HOLE || (k === CRUMB && this.gone[c] === 1)) && !fill[c]) { consumed = true; break; }
        if (k !== ICE) { if (k === BELT) d = this.L.aux[c]; else if (k === DEFLECT) d = TURN[this.L.aux[c]][d]; else break; }
      }
    } else {
      for (;;) {
        const c = nb[cur * 4 + di];
        if (c < 0 || !this.enter(c, di, true, q) || occ[c]) break;
        cur = c;
        if ((kind[c] === HOLE || (kind[c] === CRUMB && this.gone[c] === 1)) && !fill[c]) { consumed = true; break; }
        if (kind[c] !== ICE) break;
      }
    }
    if (cur === n) return -1;
    if (!consumed && kind[cur] === BTELE) { const t = twin[cur]; if (t >= 0 && t !== n && !occ[t]) cur = t; } // a box teleporter
    const slot = this.slotAt[n], col = this.scol[slot];
    const newCol = !consumed && this.paint && this.C.paint[cur] !== 0 ? this.C.paint[cur] : col;
    occ[n] = 0;
    if (!consumed) occ[cur] = newCol + 1;
    // the player follows (and slides on ice; doors and holes still count as they were before the push, beams as after it)
    const laser = this.laser;
    if (laser && this.lit(n)) { // the player would stand in a beam
      if (!consumed) occ[cur] = 0;
      occ[n] = col + 1;
      return -1;
    }
    let pos = n;
    if (this.slides[n] === 1) pos = this.ride(n, di, q);
    if (kind[pos] === TELE) { const t = twin[pos]; if (t >= 0 && !occ[t] && !(laser && this.lit(t))) pos = t; }
    return this.child(n, slot, col, cur, consumed, newCol, pos, false);
  }

  // Pulls the box behind the player on q one cell, onto q, the player moving in direction di (working position = the
  // parent node). Returns the child node like tryPush, or -1.
  tryPull(q, di) {
    const kind = this.L.kind, { occ, fill } = this, b = this.C.nb[q * 4 + OPP[di]];
    if (this.C.sticky !== null && this.C.sticky[b] === 1) return -1; // stuck on a sticky target
    if (kind[b] === ARROW && this.L.aux[b] !== di) return -1; // a box leaves a one-way gate only through its front
    if (kind[b] === DOOR && !this.enter(b, di, true, q)) return -1; // a shut door holds the box it lifted
    if (!this.enter(q, di, true, q)) return -1;
    const consumed = (kind[q] === HOLE || (kind[q] === CRUMB && this.gone[q] === 1)) && !fill[q];
    const slot = this.slotAt[b], col = this.scol[slot];
    const newCol = !consumed && this.paint && this.C.paint[q] !== 0 ? this.C.paint[q] : col;
    occ[b] = 0;
    if (consumed) fill[q] = 1; else occ[q] = newCol + 1;
    const pos = this.move(q, di); // the player steps on (beams and the box as after the pull)
    let child = -1;
    if (pos >= 0) child = this.child(b, slot, col, q, consumed, newCol, pos, true);
    else { if (!consumed) occ[q] = 0; occ[b] = col + 1; }
    if (consumed) fill[q] = 0;
    return child;
  }

  // The child of a push or pull: the box of slot (colour col) moved from n to cur (or fell in there), now colour newCol,
  // the player on pos. occ holds the child's boxes; restores the parent's occ.
  child(n, slot, col, cur, consumed, newCol, pos, pull) {
    const kind = this.L.kind, { occ, fill, tmp, B0 } = this;
    const item = this.items && (kind[pos] === KEY || kind[pos] === LOCK || kind[pos] === CRUMB || kind[pos] === LATCH || kind[pos] === MAGNET) && this.gone[pos] === 0 ? this.C.itemIndex[pos] : -1;
    const latch = !consumed && kind[cur] === LATCH && this.gone[cur] === 0 ? this.C.itemIndex[cur] : -1; // the box latches the switch
    if (this.belts) { // the belts carry on what they can
      const r = this.settleRun(pos, consumed ? cur : -1, item >= 0, latch >= 0 ? cur : -1);
      if (r !== -2) {
        let res = -1;
        if (r === -1) this.undo(); else res = this.settledChild(r, pull, consumed ? INF : cur);
        if (!consumed) occ[cur] = 0;
        occ[n] = col + 1;
        return res;
      }
      this.undo();
    }
    // child record
    tmp.set(this.cur);
    let k = B0 + slot;
    const v = consumed ? INF : cur, lo = B0 + this.gs[slot], hi = B0 + this.ge[slot] - 1;
    if (this.paint) { // the colours move with the cells
      const cc = this.ccol;
      cc.set(this.scol);
      while (k > lo && tmp[k - 1] > v) { tmp[k] = tmp[k - 1]; cc[k - B0] = cc[k - 1 - B0]; k--; }
      while (k < hi && tmp[k + 1] < v) { tmp[k] = tmp[k + 1]; cc[k - B0] = cc[k + 1 - B0]; k++; }
      cc[k - B0] = newCol;
      for (let w = 0; w < this.CW; w++) tmp[this.K0 + w] = 0;
      for (let s = 0; s < this.nB; s++) tmp[this.K0 + (s >> 3)] |= cc[s] << ((s & 7) * 2);
    } else {
      while (k > lo && tmp[k - 1] > v) { tmp[k] = tmp[k - 1]; k--; }
      while (k < hi && tmp[k + 1] < v) { tmp[k] = tmp[k + 1]; k++; }
    }
    tmp[k] = v;
    let ok = true;
    if (!this.noGoal) {
      if (this.deadCheck(false, consumed ? -1 : cur, newCol)) ok = false;
      else {
        const hval = this.heuristic();
        if (hval < 0) ok = false;
        else { this.tmpH = hval; this.tmpWon = this.isWon(); }
      }
    } else { this.tmpH = 0; this.tmpWon = 0; }
    let child = -1;
    if (ok) {
      this.exactPos = pos; this.boxTo = cur;
      if (consumed) { const j = this.C.holeIndex[cur]; tmp[1 + (j >> 4)] |= 1 << (j & 15); fill[cur] = 1; }
      if (item >= 0) tmp[this.I0 + (item >> 4)] |= 1 << (item & 15); // the player slid onto a key or into a lock
      if (latch >= 0) tmp[this.I0 + (latch >> 4)] |= 1 << (latch & 15);
      if (pull) tmp[this.P0]++;
      tmp[0] = pos;
      child = this.intern(tmp);
      if (consumed) fill[cur] = 0;
    }
    if (!consumed) occ[cur] = 0;
    occ[n] = col + 1;
    return child;
  }

  // Item step k of the last walk() (working position = the parent node): the child node, the player on the item.
  // (Or a step that sets something going on a belt.) Returns -1 only when the belts would leave the player in a beam.
  tryItem(k) { return this.stepTo(this.itemR[k]); }
  stepTo(r) {
    const tmp = this.tmp, j = this.C.itemIndex[r], item = j >= 0 && this.gone[r] === 0;
    if (this.belts) {
      const pos = this.settleRun(r, -1, item);
      if (pos === -1) { this.undo(); return -1; }
      if (pos >= 0) return this.settledChild(pos, false, INF);
      this.undo();
    }
    tmp.set(this.cur);
    if (item) tmp[this.I0 + (j >> 4)] |= 1 << (j & 15);
    tmp[0] = r;
    this.exactPos = r; this.boxTo = INF;
    const hval = this.noGoal ? 0 : this.heuristic(); // the boxes did not move: never dead, won only on a level with exits
    this.tmpH = hval < 0 ? 0 : hval; this.tmpWon = this.isWon();
    return this.intern(tmp);
  }

  // ----- belts keep running (engine.settle()) -----
  // Changes to the working arrays go through set() and are taken back by undo().
  set(a, i, v) { const log = this.log, k = this.logN; log[k] = a; log[k + 1] = i; log[k + 2] = a[i]; this.logN = k + 3; a[i] = v; }
  undo() {
    const log = this.log;
    for (let k = this.logN - 3; k >= 0; k -= 3) log[k][log[k + 1]] = log[k + 2];
    this.logN = 0;
    this.keys = this.keys0; this.pulls = this.pulls0;
  }
  // Recounts the plates held by boxes (and latched switches) after boxes moved.
  recountPlates() {
    if (!this.C.has.door) return;
    const plates = this.L.plates, kind = this.L.kind, occ = this.occ, gone = this.gone;
    for (let id = 0; id < 3; id++) {
      let on = 0;
      for (const c of plates[id]) if (kind[c] === LATCH ? gone[c] : occ[c]) on++;
      if (on !== this.pb[id]) this.set(this.pb, id, on);
    }
  }
  // The first belt cell whose box or player (on pos) could move on now, or -1.
  mover(pos) {
    const bc = this.C.belts, { aux } = this.L, nb = this.C.nb, occ = this.occ;
    for (let k = 0; k < bc.length; k++) {
      const c = bc[k], isBox = occ[c] !== 0;
      if (!isBox && c !== pos) continue;
      const d = aux[c], x = nb[c * 4 + d];
      if (x < 0 || occ[x] || !this.enter(x, d, isBox, pos)) continue;
      if (isBox ? x === pos : this.laser && this.lit(x)) continue;
      return c;
    }
    return -1;
  }
  // Would anything on a belt move on with the player on pos (the working position otherwise)? For walk().
  settles(pos) { return this.mover(pos) >= 0; }
  // The working position has just changed (a push or pull moved a box, already in occ; or the player stepped onto pos):
  // applies the rest of that change to the working arrays (the hole filled at `filled`, the item under the player when
  // item is true, a switch latched by the box), then lets the belts carry on what they can.
  // Returns the player's cell after it, -2 if nothing moved (the working arrays are then changed all the same: undo()),
  // -1 if the player ends up in a beam. Leaves the changes in place, for settledChild() and undo().
  settleRun(pos, filled, item, latchAt = -1) {
    const { kind, aux, twin } = this.L, nb = this.C.nb, occ = this.occ, fill = this.fill, gone = this.gone;
    this.logN = 0; this.keys0 = this.keys; this.pulls0 = this.pulls;
    if (filled >= 0) this.set(fill, filled, 1);
    const take = (c) => {
      this.set(gone, c, 1);
      if (kind[c] === KEY) this.keys++; else if (kind[c] === LOCK) this.keys--; else if (kind[c] === MAGNET) this.pulls++;
    };
    if (item) take(pos);
    if (latchAt >= 0) this.set(gone, latchAt, 1);
    this.recountPlates();
    let moved = false;
    for (let guard = 0; guard <= this.C.n * 4; guard++) {
      const c = this.mover(pos);
      if (c < 0) break;
      moved = true;
      if (c === pos) { // the player rides on
        let p = this.ride(c, aux[c], c);
        if (this.items && (kind[p] === KEY || kind[p] === LOCK || kind[p] === CRUMB || kind[p] === LATCH || kind[p] === MAGNET) && gone[p] === 0) take(p);
        if (kind[p] === TELE) { const t = twin[p]; if (t >= 0 && !occ[t] && !(this.laser && this.lit(t))) p = t; }
        pos = p;
        this.recountPlates();
        continue;
      }
      const col = occ[c] - 1;
      let cur = c, consumed = false;
      for (let d = aux[c], steps = 0; steps <= this.C.n; steps++) {
        const x = nb[cur * 4 + d];
        if (x < 0 || occ[x] || x === pos || !this.enter(x, d, true, pos)) break;
        cur = x;
        const k = kind[x];
        if ((k === HOLE || (k === CRUMB && gone[x] === 1)) && !fill[x]) { consumed = true; break; }
        if (k !== ICE) { if (k === BELT) d = aux[x]; else if (k === DEFLECT) d = TURN[aux[x]][d]; else break; }
      }
      if (!consumed && kind[cur] === BTELE) { const t = twin[cur]; if (t >= 0 && t !== pos && !occ[t]) cur = t; }
      this.set(occ, c, 0);
      if (consumed) this.set(fill, cur, 1);
      else {
        const nc = this.paint && this.C.paint[cur] !== 0 ? this.C.paint[cur] : col;
        this.set(occ, cur, nc + 1);
        if (kind[cur] === LATCH && gone[cur] === 0) this.set(gone, cur, 1);
      }
      this.recountPlates();
    }
    if (this.laser && this.lit(pos)) return -1;
    return moved ? pos : -2;
  }
  // The child of a change that settleRun() has applied (and that moved something): builds its record from the working
  // arrays, checks it, interns it and undoes the changes. Returns the node or -1 (dead).
  settledChild(pos, pull, boxTo) {
    const tmp = this.tmp, { occ, fill, gone, B0, nB } = this, C = this.C, n = C.n;
    tmp.set(this.cur);
    for (let w = 1; w < this.B0; w++) if (w < this.I0 + this.IW || w >= this.K0) tmp[w] = 0;
    C.holes.forEach((c, j) => { if (fill[c]) tmp[1 + (j >> 4)] |= 1 << (j & 15); });
    C.items.forEach((c, j) => { if (gone[c]) tmp[this.I0 + (j >> 4)] |= 1 << (j & 15); });
    if (pull) tmp[this.P0]++;
    // boxes: each colour group in cell order (with paint all of them, their colours along), INF for those gone
    const next = new Int32Array(4);
    for (let col = 0; col < 4; col++) next[col] = B0 + this.colLo[col];
    for (let k = B0; k < B0 + nB; k++) tmp[k] = INF;
    for (let c = 0; c < n; c++) {
      if (!occ[c]) continue;
      const g = this.paint ? 0 : occ[c] - 1, k = next[g]++;
      tmp[k] = c;
      if (this.paint) tmp[this.K0 + ((k - B0) >> 3)] |= (occ[c] - 1) << (((k - B0) & 7) * 2);
    }
    tmp[0] = pos;
    let child = -1;
    let ok = true;
    if (!this.noGoal) {
      const hval = this.deadCheck(true, -1) ? -1 : this.heuristic();
      if (hval < 0) ok = false;
      else { this.tmpH = hval; this.tmpWon = this.isWon(); }
    } else { this.tmpH = 0; this.tmpWon = 0; }
    if (ok) {
      this.exactPos = pos; this.boxTo = boxTo;
      child = this.intern(tmp);
    }
    this.undo();
    return child;
  }

  // ----- goal, heuristic, dead positions (all read this.occ and the box list in this.tmp) -----
  isWon() {
    if (this.noGoal) return 0;
    const occ = this.occ, { tpos, tcol } = this.C;
    for (let t = 0; t < tpos.length; t++) if (occ[tpos[t]] !== tcol[t] + 1) return 0;
    return 1;
  }

  // Lower bound on the pushes still needed: every target needs its nearest box of the right colour. -1 = a target cannot be served.
  heuristic() {
    if (this.noGoal) return 0;
    const { tmp, B0, colLo, colHi } = this, { tdist, tcol } = this.C;
    let sum = 0;
    if (this.paint) { // any box could be painted on its way: the nearest box of any colour
      for (let ti = 0; ti < tcol.length; ti++) {
        const d = tdist[ti];
        let best = INF;
        for (let k = B0, e = B0 + this.nB; k < e; k++) { const c = tmp[k]; if (c !== INF && d[c] < best) best = d[c]; }
        if (best === INF) return -1;
        sum += best;
      }
      return sum;
    }
    for (let ti = 0; ti < tcol.length; ti++) {
      const d = tdist[ti], col = tcol[ti];
      let best = INF;
      for (let k = B0 + colLo[col], e = B0 + colHi[col]; k < e; k++) {
        const c = tmp[k];
        if (c !== INF && d[c] < best) best = d[c];
      }
      if (best === INF) return -1;
      sum += best;
    }
    return sum;
  }

  // Is the box on cell x frozen? Boxes on the current recursion path count as walls. An axis is blocked by a wall or
  // frozen box on either side (no room to push from, or nowhere to go), or by fences on both sides (the player may
  // stand on a fence, but the box cannot enter one).
  frozen(x) {
    const nb = this.C.nb, fmark = this.fmark;
    if (this.C.sticky !== null && this.C.sticky[x] === 1) return true;
    if (this.C.has.pull) return false; // a box against a wall can still be pulled away
    if (this.L.kind[x] === BELT) return false; // a belt may carry it off once its way is free
    fmark[x] = 1;
    const l = nb[x * 4 + 2], r = nb[x * 4 + 3], u = nb[x * 4], d = nb[x * 4 + 1];
    const res = (this.blocks(l) || this.blocks(r) || (this.fence && this.fences(l, r))) &&
      (this.blocks(u) || this.blocks(d) || (this.fence && this.fences(u, d)));
    fmark[x] = 0;
    return res;
  }
  fences(a, b) {
    const kind = this.L.kind;
    return kind[a] === FENCE && kind[b] === FENCE;
  }
  blocks(c) {
    return c < 0 || this.L.kind[c] === WALL || (this.occ[c] !== 0 && (this.fmark[c] === 1 || this.frozen(c)));
  }

  // all = check every box for freezing (start positions); otherwise only the box just pushed to `moved` (-1 = it fell into a hole).
  deadCheck(all, moved, movedCol) {
    const { tmp, B0, nB, slotCol } = this, { reach, tcount } = this.C, target = this.L.target;
    const anyFrozen = all || (moved >= 0 && this.frozen(moved));
    if (this.paint) { // colours can change: a box is useful if it can reach any target
      const reachAny = this.C.reachAny, occ = this.occ;
      let useful = 0;
      for (let k = 0; k < nB; k++) {
        const c = tmp[B0 + k];
        if (c === INF) continue;
        if (anyFrozen && target[c] !== occ[c] && this.frozen(c)) {
          if (target[c]) return true; // a frozen box can never be painted again, and blocks this target for good
          continue;
        }
        if (reachAny[c]) useful++;
      }
      return useful < this.C.tpos.length;
    }
    if (!anyFrozen) {
      // only the moved box changed: it matters if it is now useless (or gone)
      if (moved >= 0 && reach[movedCol][moved]) return false;
      let useful = 0;
      for (let k = 0; k < nB; k++) if (slotCol[k] === movedCol) { const c = tmp[B0 + k]; if (c !== INF && reach[movedCol][c]) useful++; }
      return useful < tcount[movedCol];
    }
    const useful = [0, 0, 0, 0];
    for (let k = 0; k < nB; k++) {
      const c = tmp[B0 + k], col = slotCol[k];
      if (c === INF) continue;
      const home = target[c] === col + 1;
      if (!home && this.frozen(c)) {
        if (target[c]) return true; // blocks a target of another colour for good
        continue;
      }
      if (reach[col][c]) useful[col]++;
    }
    for (let col = 0; col < 4; col++) if (useful[col] < tcount[col]) return true;
    return false;
  }

  // ----- node store -----
  // Merged nodes are found by their boxes alone (the player position is compared through the node's area).
  hash(buf, off) {
    let h = 2166136261;
    for (let i = this.canon ? 1 : 0; i < this.R; i++) h = Math.imul(h ^ buf[off + i], 16777619);
    return (h ^ (h >>> 15)) >>> 0;
  }
  // Returns the index of the node equal to rec; this.isNew tells whether it was just added.
  // The working position (occ, fill) must be the one rec describes.
  intern(rec) {
    const R = this.R, RW = this.RW, first = this.canon ? 1 : 0, p = rec[0];
    if (this.count * 2 >= this.tcap) this.growTable();
    const mask = this.tcap - 1, pool = this.pool, table = this.table;
    let slot = this.hash(rec, 0) & mask;
    for (;;) {
      const i = table[slot];
      if (i < 0) break;
      let same = true;
      for (let k = first, o = i * R; k < R; k++) if (pool[o + k] !== rec[k]) { same = false; break; }
      if (same && (!first || (this.region[i * RW + (p >> 5)] >>> (p & 31)) & 1)) { this.isNew = false; return i; }
      slot = (slot + 1) & mask;
    }
    if (this.count === this.cap) this.growPool();
    const i = this.count++;
    if (first) { rec[0] = this.area(p, rec); this.region.set(this.tmpRegion, i * RW); }
    this.pool.set(rec, i * R);
    table[slot] = i;
    this.hv[i] = this.tmpH; this.won[i] = this.tmpWon;
    this.isNew = true;
    return i;
  }
  growTable() {
    this.tcap *= 2;
    const table = new Int32Array(this.tcap).fill(-1), mask = this.tcap - 1;
    for (let i = 0; i < this.count; i++) {
      let slot = this.hash(this.pool, i * this.R) & mask;
      while (table[slot] >= 0) slot = (slot + 1) & mask;
      table[slot] = i;
    }
    this.table = table;
  }
  growPool() {
    const grow = (a, len) => { const b = new a.constructor(len); b.set(a); return b; };
    this.cap *= 2;
    this.pool = grow(this.pool, this.cap * this.R);
    this.region = grow(this.region, this.cap * this.RW);
    for (const k of ['g', 'parent', 'pinfo', 'hv', 'won']) this[k] = grow(this[k], this.cap);
  }

  // After walk(): the walking distance to the nearest exit reached, -1 if none (this.exitAt = that exit).
  exitDist() {
    const exits = this.C.exits, seen = this.seen, stamp = this.stamp, dist = this.dist;
    let best = -1;
    for (let k = 0; k < exits.length; k++) {
      const c = exits[k];
      if (seen[c] === stamp && (best < 0 || dist[c] < best)) { best = dist[c]; this.exitAt = c; }
    }
    return best;
  }

  // ----- best-first search -----
  // mode  'moves'   fewest player moves (needs exact: true)
  //       'pushes'  fewest pushes
  //       'any'     some solution as fast as possible (greedy on the heuristic); still proves unsolvability when it runs dry
  // Generator: yields the number of expanded nodes every `chunk` expansions, returns
  //   { solvable, exhausted, moves, pushes, path, states, expanded }   path = direction indices for engine.step()
  *run({ mode = 'moves', maxStates = 250000, chunk = 5000 } = {}) {
    const root = this.root, exits = this.C.exits !== null;
    if (this.won[root] && !exits) return { solvable: true, exhausted: true, moves: 0, pushes: 0, path: [], states: 1, expanded: 0 };
    if (this.startDead) return { solvable: false, exhausted: true, states: 1, expanded: 0 };
    const greedy = mode === 'any', byMoves = mode === 'moves';
    const buckets = [];
    const put = (i, f) => { (buckets[f] ||= []).push(i); if (f < fmin) fmin = f; };
    let fmin = 0, expanded = 0;
    let done = new Int32Array(this.cap).fill(-1); // g a node was last expanded with
    this.g[root] = 0; this.parent[root] = -1;
    put(root, this.hv[root]);
    for (;;) {
      while (fmin < buckets.length && !(buckets[fmin]?.length)) fmin++;
      if (fmin >= buckets.length) return { solvable: false, exhausted: true, states: this.count, expanded };
      const i = buckets[fmin].pop();
      if (i < 0) return this.finish(-1 - i, expanded, true); // a goal entry: all boxes home, and the walk to an exit
      const gi = this.g[i];
      if (done.length < this.cap) { const d = new Int32Array(this.cap).fill(-1); d.set(done); done = d; }
      if (done[i] === gi || (!greedy && fmin !== gi + this.hv[i])) continue; // already expanded, or an outdated queue entry
      if (this.won[i] && !exits) return this.finish(i, expanded);
      done[i] = gi;
      this.load(i);
      const np = this.walk(this.pool[i * this.R]);
      if (exits && this.won[i]) {
        const d = this.exitDist();
        if (d >= 0) {
          if (greedy) return this.finish(i, expanded, true);
          put(-1 - i, byMoves ? gi + d : gi);
        }
      }
      for (let k = 0; k < np; k++) {
        const j = this.tryPush(this.pushQ[k], this.pushD[k], this.pushN[k]);
        if (j < 0) continue;
        const gj = gi + (byMoves ? this.pushC[k] + 1 : 1);
        if (!this.isNew && (greedy || gj >= this.g[j])) continue;
        this.g[j] = gj; this.parent[j] = i; this.pinfo[j] = this.pushQ[k] * 8 + this.pushD[k];
        if (greedy && this.won[j] && !exits) return this.finish(j, expanded);
        put(j, greedy ? this.hv[j] : gj + this.hv[j]);
      }
      for (let k = 0, npl = this.npl; k < npl; k++) { // pulls (the list is gone after the next walk: copy what is needed)
        const q = this.pullQ[k], di = this.pullD[k], j = this.tryPull(q, di);
        if (j < 0) continue;
        const gj = gi + (byMoves ? this.pullC[k] + 1 : 1);
        if (!this.isNew && (greedy || gj >= this.g[j])) continue;
        this.g[j] = gj; this.parent[j] = i; this.pinfo[j] = q * 8 + 4 + di;
        if (greedy && this.won[j] && !exits) return this.finish(j, expanded);
        put(j, greedy ? this.hv[j] : gj + this.hv[j]);
      }
      for (let k = 0, ni = this.ni; k < ni; k++) {
        const j = this.tryItem(k);
        if (j < 0) continue;
        const gj = gi + (byMoves ? this.itemC[k] + 1 : 0);
        if (!this.isNew && (greedy || gj >= this.g[j])) continue;
        this.g[j] = gj; this.parent[j] = i; this.pinfo[j] = -1 - (this.itemQ[k] * 4 + this.itemD[k]);
        put(j, greedy ? this.hv[j] : gj + this.hv[j]);
      }
      if (this.count >= maxStates) return { solvable: false, exhausted: false, states: this.count, expanded };
      if (++expanded % chunk === 0) yield expanded;
    }
  }

  // Rebuilds the move sequence that leads to node i (and on to the nearest exit).
  finish(i, expanded, toExit = false) {
    const chain = [];
    for (let k = i; k >= 0; k = this.parent[k]) chain.push(k);
    chain.reverse();
    const path = [];
    let p = this.startP, pushes = 0;
    for (let c = 1; c < chain.length; c++) {
      const raw = this.pinfo[chain[c]], isItem = raw < 0, info = isItem ? -1 - raw : raw, q = isItem ? info >> 2 : info >> 3, di = info & 3;
      const isPull = !isItem && (info & 4) !== 0;
      this.load(chain[c - 1]);
      this.walk(p);
      const steps = [];
      for (let x = q; x !== p; x = this.prev[x]) steps.push(this.prevDir[x]);
      for (let s = steps.length - 1; s >= 0; s--) path.push(steps[s]);
      path.push(isPull ? di + 4 : di);
      if (isItem) { this.stepTo(this.move(q, di)); p = this.exactPos; }
      else if (isPull) { this.tryPull(q, di); p = this.exactPos; pushes++; }
      else { this.tryPush(q, di, this.C.nb[q * 4 + di]); p = this.exactPos; pushes++; }
    }
    if (toExit) {
      this.load(i);
      this.walk(p);
      this.exitDist();
      const steps = [];
      for (let x = this.exitAt; x !== p; x = this.prev[x]) steps.push(this.prevDir[x]);
      for (let s = steps.length - 1; s >= 0; s--) path.push(steps[s]);
    }
    return { solvable: true, exhausted: false, moves: path.length, pushes, path, states: this.count, expanded };
  }

  // ----- whole push graph -----
  // Breadth-first over pushes from the start node. Nodes are numbered in the order they are found, so depth never decreases
  // with the index and the edges of node i are edgeTo[edgeStart[i] .. edgeStart[i + 1]).
  // Won nodes are not expanded. On a level with exits they are, and a node with all boxes home stays won only when the
  // player can walk to an exit from it. Stops expanding once maxStates nodes exist, or at the first node maxDepth pushes deep
  // (complete = false; every node up to maxDepth is there, numbered as without the limit).
  // Item steps (keys and locks) are edges too and count as one step deep; their edgeItem is 1 and edgeFrom/edgeDest INF
  // (edgeItem is null for levels without keys).
  //   { count, expanded, complete, depth, edgeStart, edgeTo, edgeFrom, edgeDest, edgeItem }   edgeFrom/edgeDest = cells of the pushed box
  explore({ maxStates = 200000, maxDepth = Infinity } = {}) {
    let ecap = 4096, ne = 0;
    let edgeTo = new Int32Array(ecap), edgeFrom = new Uint16Array(ecap), edgeDest = new Uint16Array(ecap);
    let edgeItem = this.items || this.belts ? new Uint8Array(ecap) : null;
    const starts = [0];
    let i = 0;
    this.g[this.root] = 0;
    if (!this.startDead) {
      const exits = this.C.exits !== null;
      for (; i < this.count && this.count < maxStates && this.g[i] < maxDepth; i++) {
        if (!this.won[i] || exits) {
          this.load(i);
          const np = this.walk(this.pool[i * this.R]), gi = this.g[i];
          if (exits && this.won[i] && this.exitDist() < 0) this.won[i] = 0;
          for (let k = 0; k < np; k++) {
            const from = this.pushN[k];
            const j = this.tryPush(this.pushQ[k], this.pushD[k], from);
            if (j < 0) continue;
            if (this.isNew) this.g[j] = gi + 1;
            if (ne === ecap) {
              ecap *= 2;
              const a = new Int32Array(ecap), b = new Uint16Array(ecap), c = new Uint16Array(ecap);
              a.set(edgeTo); b.set(edgeFrom); c.set(edgeDest);
              edgeTo = a; edgeFrom = b; edgeDest = c;
              if (edgeItem !== null) { const d = new Uint8Array(ecap); d.set(edgeItem); edgeItem = d; }
            }
            edgeTo[ne] = j; edgeFrom[ne] = from; edgeDest[ne] = this.boxTo; ne++;
          }
          for (let k = 0, npl = this.npl; k < npl; k++) { // pulls, like pushes
            const q = this.pullQ[k], di = this.pullD[k], from = this.C.nb[q * 4 + OPP[di]];
            const j = this.tryPull(q, di);
            if (j < 0) continue;
            if (this.isNew) this.g[j] = gi + 1;
            if (ne === ecap) {
              ecap *= 2;
              const a = new Int32Array(ecap), b = new Uint16Array(ecap), c = new Uint16Array(ecap);
              a.set(edgeTo); b.set(edgeFrom); c.set(edgeDest);
              edgeTo = a; edgeFrom = b; edgeDest = c;
              if (edgeItem !== null) { const d = new Uint8Array(ecap); d.set(edgeItem); edgeItem = d; }
            }
            edgeTo[ne] = j; edgeFrom[ne] = from; edgeDest[ne] = this.boxTo; ne++;
          }
          if (edgeItem !== null) for (let k = 0, ni = this.ni; k < ni; k++) { // item steps (and steps that set a belt going)
            const j = this.tryItem(k);
            if (j < 0) continue;
            if (this.isNew) this.g[j] = gi + 1;
            if (ne === ecap) {
              ecap *= 2;
              const a = new Int32Array(ecap), b = new Uint16Array(ecap), c = new Uint16Array(ecap), d = new Uint8Array(ecap);
              a.set(edgeTo); b.set(edgeFrom); c.set(edgeDest); d.set(edgeItem);
              edgeTo = a; edgeFrom = b; edgeDest = c; edgeItem = d;
            }
            edgeTo[ne] = j; edgeFrom[ne] = INF; edgeDest[ne] = INF; edgeItem[ne] = 1; ne++;
          }
        }
        starts.push(ne);
      }
    }
    return {
      count: this.count, expanded: i, complete: i === this.count, depth: this.g,
      edgeStart: Int32Array.from(starts), edgeTo: edgeTo.subarray(0, ne), edgeFrom: edgeFrom.subarray(0, ne), edgeDest: edgeDest.subarray(0, ne), edgeItem: edgeItem && edgeItem.subarray(0, ne),
    };
  }

  // Box cells of node i as [{ pos, col }] (boxes swallowed by holes are left out), and the engine state of node i.
  boxesOf(i) {
    const out = [];
    for (let k = 0; k < this.nB; k++) { const c = this.pool[i * this.R + this.B0 + k]; if (c !== INF) out.push({ pos: c, col: this.colOf(i, k) }); }
    return out;
  }
  // Colour of box slot k in node i.
  colOf(i, k) {
    return this.paint ? (this.pool[i * this.R + this.K0 + (k >> 3)] >> ((k & 7) * 2)) & 3 : this.slotCol[k];
  }
  stateOf(i) {
    const b = this.boxesOf(i), holes = this.C.holes, o = i * this.R;
    return {
      p: this.pool[o], bp: b.map((x) => x.pos), bc: b.map((x) => x.col),
      fl: holes.filter((_, j) => (this.pool[o + 1 + (j >> 4)] >> (j & 15)) & 1),
      it: this.C.items.filter((c, j) => ((this.pool[o + this.I0 + (j >> 4)] >> (j & 15)) & 1) && !(c === this.pool[o] && this.L.kind[c] === CRUMB)), // the floor under the player has not crumbled yet
      ...(this.C.has.pull && this.pool[o + this.P0] ? { pu: this.pool[o + this.P0] } : {}),
    };
  }
}
