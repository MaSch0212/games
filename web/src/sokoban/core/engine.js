// Sokoban rules engine. Pure functions, no DOM: shared by the game UI and the Node tools
// (solver, generator, classifier), so a level is solvable in the tools exactly when it is in the game.
//
// Level text format (one string per row):
//   #  wall            (space) floor          @  player start       +  player on plain target
//   $  box             A B C   coloured box 1-3
//   .  target          a b c   coloured target 1-3        *  plain box on plain target
//   O  hole            ~  ice
//   ^ v < >  one-way arrow
//   x y z    pressure plate     X Y Z  door that is open only while the matching plate is occupied
//            I J K  inverted door (plates x y z): open only while no matching plate is occupied
//            E F G  every-plate door (plates x y z): open only while every matching plate is occupied
//   1 2 3    teleporter (each digit appears exactly twice)
//   4 5 6    box teleporter (each digit appears exactly twice)
//   =        fence: the player can cross it, boxes cannot
//   _        sticky target (plain): a box pushed onto it is stuck there for good
//   U D L R  laser emitter (a wall) firing up / down / left / right
//   p q r    paint tile: a box that ends a push on it takes colour 1 / 2 / 3 (the colours of A B C)
//   k        key            H  lock
//   %        exit
//   n s w e  conveyor belt moving north (up) / south / west / east
//   / \      deflector: turns whatever enters it by 90 degrees
//   :        crumbling floor: becomes a hole once the player has walked off it
//   f g h    latching switch (plates x y z): once pressed it stays pressed for good
//   m        magnet: picking it up allows one pull
//
// Rules
//   - A box only counts on a target of its own colour. Extra boxes may exist (they fill holes).
//   - A box pushed into a hole fills it (box and hole disappear, the cell becomes floor). The player cannot cross an open hole.
//   - Ice: a player or pushed box keeps sliding in its direction while it stands on ice. Sliding stops before obstacles.
//   - Arrows (one-way gates) can only be entered, and only be left, in the arrow's direction (players and boxes, pulled
//     boxes too).
//   - A door is passable while a box or the player stands on a plate with the same letter. Evaluated before each move.
//     An inverted door is passable exactly when that door would not be; an every-plate door needs all its plates held.
//     A door that shuts while a box or the player stands in it lifts them up with it: the player can step down off it
//     (to any side the move rules allow), a lifted box cannot be pushed or pulled until the door opens again.
//   - Teleporter: the player ending a move on one is moved to its twin (unless a box sits on the twin).
//   - Box teleporter: a box that ends a push on one (after any sliding) is moved to its twin, unless a box sits on the
//     twin or the player steps onto it with this push; it then stays on the pad. The player walks over box teleporters
//     like floor, and a box standing on a pad only jumps when a push brings it there.
//   - Fence: the player walks over it like floor; a box can never enter it.
//   - Sticky target: a plain target; a box that ends a push on it can never be pushed again.
//   - Laser: an emitter is a wall that fires a beam in its direction. The beam runs until a wall, a shut door or a box
//     stops it; it crosses open doors and turns on deflectors like a box would. The player can never stand in a beam:
//     not walking or sliding into it, not after a push, not by teleporting, not when a box or a door that opens lets it
//     through. Beams are evaluated with the boxes where they are at that moment (for a push: after the box has moved),
//     doors as the plates are held then, the plate under the player's new cell included (inBeam()).
//   - Paint: a box whose push ends on a paint tile takes the tile's colour (the player and sliding through do nothing;
//     a box only slides over ice, so it always stops on a paint tile).
//   - Keys and locks: the player ending a move on a key picks it up; a closed lock can only be entered by the player
//     carrying a key, which opens it for good and uses the key up (any key opens any lock). Boxes cannot enter a key that
//     is still lying there or a closed lock; taken keys and opened locks are floor. Beams pass keys and locks. The state
//     lists the taken keys and opened locks (it); the keys carried are the taken keys minus the opened locks.
//   - Exit: in a level with exits, the level is only won when the player also stands on an exit (boxes may cross it).
//   - Conveyor belt: a player or box that ends a move on a belt is carried on in the belt's direction, cell by cell, as
//     long as it stands on a belt (each belt sets the direction) or on ice (which keeps it). It stops in front of
//     anything it could not enter (for the player also a beam; for a box also the player), like sliding on ice. Belts
//     keep running: whatever stands on a belt is carried on as soon as its way is free again (a box moved away, the
//     player stepped aside, a door opened), at the end of the move that freed it (settle()). Belts that could carry
//     something round in a loop are an error. (Nothing starts on a belt: the level text cannot say so.)
//     Belts can be entered from any side, but a box cannot be pushed onto a belt against its direction; a player who
//     stands on a belt (because something blocks the way on) can step off to any side or push forward, but not step
//     back to where the belt comes from: against it on a straight belt, back round the curve on one that turns
//     (L.beltBack).
//   - Deflector: a player, box or laser beam that enters one is turned (/ : right <-> up, left <-> down; \ : right <->
//     down, left <-> up) and moves on in the new direction, like on ice; it stops on the deflector only when the way on
//     is blocked. Deflectors, belts and ice that could carry something round in a loop are an error.
//   - Latching switch: a plate (of letter x, y or z) that stays held for good once the player ends a move on it or a box
//     ends a push on it (sliding over it does nothing). Doors count it with the plates of its letter. The state lists
//     latched switches with the taken keys and opened locks (it).
//   - Magnet: the player ending a move on one picks it up (boxes cannot enter a magnet that is still lying there).
//     Each magnet carried allows one pull: a move away from a box right behind the player (direction index + 4 in
//     step()), which drags that box one cell, onto the cell the player left. The box only moves that one cell (it does
//     not slide, ride or jump; it falls into a hole, takes paint and latches a switch there like after a push). A box on
//     a sticky target or lifted by a shut door cannot be pulled. The state counts the pulls made (pu); magnets carried = taken magnets - pulls.
//   - Crumbling floor: floor for the player and boxes until the player walks off it (a move or push that starts on
//     it); from then on it is a hole (for the rest of that move too), which a box can fill like any hole. The state
//     lists crumbled cells with the taken keys and opened locks (it), and a filled one with the filled holes (fl).

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_LIST = ['up', 'down', 'left', 'right'];
export const K = { FLOOR: 0, WALL: 1, HOLE: 2, ICE: 3, ARROW: 4, DOOR: 5, PLATE: 6, TELE: 7, FENCE: 8, KEY: 9, LOCK: 10, BELT: 11, DEFLECT: 12, BTELE: 13, CRUMB: 14, LATCH: 15, MAGNET: 16 };

const ARROW_CH = { '^': 0, v: 1, '<': 2, '>': 3 };
const BOX_CH = { $: 0, A: 1, B: 2, C: 3 };
const TARGET_CH = { '.': 0, a: 1, b: 2, c: 3 };
const PLATE_CH = { x: 0, y: 1, z: 2 };
const LATCH_CH = { f: 0, g: 1, h: 2 };
const DOOR_CH = { X: 0, Y: 1, Z: 2, I: 0, J: 1, K: 2, E: 0, F: 1, G: 2 };
const DOOR_MODE = { X: 0, Y: 0, Z: 0, I: 1, J: 1, K: 1, E: 2, F: 2, G: 2 };
export const DOOR_MECH = ['door', 'invdoor', 'alldoor']; // by door mode
const EMIT_CH = { U: 0, D: 1, L: 2, R: 3 };
const PAINT_CH = { p: 1, q: 2, r: 3 };
const BELT_CH = { n: 0, s: 1, w: 2, e: 3 };
const DEFLECT_CH = { '/': 0, '\\': 1 };
// TURN[deflector][direction entering it] = direction leaving it
export const TURN = [[3, 2, 1, 0], [2, 3, 0, 1]];

export function parseLevel(rows) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const n = w * h;
  const L = {
    w, h, n,
    kind: new Uint8Array(n).fill(K.WALL),
    aux: new Uint8Array(n),          // arrow or belt direction index / door id / plate id / teleporter id
    beltFrom: new Int8Array(n).fill(-1), // belt: the direction of the belt that feeds it where it is drawn joined to it (from behind, or from one side: a curve), -1 for none
    beltBack: new Int8Array(n).fill(-1), // belt: the direction the player cannot step off it in (back where it comes from)
    belts: [],                       // the belt cells, in cell order (settle() tries them in this order)
    dmode: new Uint8Array(n),        // door: 0 = open while a plate is held, 1 = inverted, 2 = every plate
    target: new Uint8Array(n),       // 0 = none, else colour + 1
    sticky: new Uint8Array(n),       // 1 = sticky target
    paint: new Uint8Array(n),        // colour a paint tile gives a box (1-3), 0 = none
    exit: new Uint8Array(n),         // 1 = exit
    exits: [],                       // the exit cells
    targets: [],
    plates: [[], [], []],
    twin: new Int16Array(n).fill(-1),
    beams: [],                       // laser beams: the cells each one crosses when nothing stands in its way, emitter first
    beamDirs: [],                    // per beam: the direction it leaves each of its cells in (deflectors turn it)
    beamDoors: false,                // some beam crosses a door
    beamCell: new Uint8Array(n),     // 1 = some beam can cross this cell
    emit: new Int8Array(n).fill(-1), // direction of the laser emitter on a cell
    start: { p: -1, bp: [], bc: [], fl: [], it: [] },
    errors: [],
    mech: [],
  };
  const tele = {}, btele = {};
  const has = new Set();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = x < rows[y].length ? rows[y][x] : '#';
      const i = y * w + x;
      if (c === '#') continue;
      if (c in EMIT_CH) { L.emit[i] = EMIT_CH[c]; has.add('laser'); continue; } // an emitter is a wall
      L.kind[i] = K.FLOOR;
      if (c === ' ') continue;
      if (c === '@' || c === '+') L.start.p = i;
      if (c === '+') L.target[i] = 1;
      if (c in BOX_CH) { L.start.bp.push(i); L.start.bc.push(BOX_CH[c]); if (BOX_CH[c]) has.add('color'); }
      else if (c === '*') { L.start.bp.push(i); L.start.bc.push(0); L.target[i] = 1; }
      else if (c === '_') { L.target[i] = 1; L.sticky[i] = 1; has.add('sticky'); }
      else if (c in TARGET_CH) { L.target[i] = TARGET_CH[c] + 1; if (TARGET_CH[c]) has.add('color'); }
      else if (c === 'O') { L.kind[i] = K.HOLE; has.add('hole'); }
      else if (c === '~') { L.kind[i] = K.ICE; has.add('ice'); }
      else if (c in ARROW_CH) { L.kind[i] = K.ARROW; L.aux[i] = ARROW_CH[c]; has.add('arrow'); }
      else if (c in PLATE_CH) { L.kind[i] = K.PLATE; L.aux[i] = PLATE_CH[c]; L.plates[PLATE_CH[c]].push(i); }
      else if (c in DOOR_CH) { L.kind[i] = K.DOOR; L.aux[i] = DOOR_CH[c]; L.dmode[i] = DOOR_MODE[c]; has.add(DOOR_MECH[DOOR_MODE[c]]); }
      else if (c in LATCH_CH) { L.kind[i] = K.LATCH; L.aux[i] = LATCH_CH[c]; L.plates[LATCH_CH[c]].push(i); has.add('latch'); }
      else if (c === '=') { L.kind[i] = K.FENCE; has.add('fence'); }
      else if (c === '%') { L.exit[i] = 1; L.exits.push(i); has.add('exit'); }
      else if (c === 'k') { L.kind[i] = K.KEY; has.add('key'); }
      else if (c === 'm') { L.kind[i] = K.MAGNET; has.add('pull'); }
      else if (c === 'H') { L.kind[i] = K.LOCK; has.add('key'); }
      else if (c in BELT_CH) { L.kind[i] = K.BELT; L.aux[i] = BELT_CH[c]; has.add('belt'); }
      else if (c in DEFLECT_CH) { L.kind[i] = K.DEFLECT; L.aux[i] = DEFLECT_CH[c]; has.add('deflect'); }
      else if (c === ':') { L.kind[i] = K.CRUMB; has.add('crumble'); }
      else if (c in PAINT_CH) { L.paint[i] = PAINT_CH[c]; has.add('paint'); }
      else if (c >= '1' && c <= '3') { L.kind[i] = K.TELE; L.aux[i] = +c; (tele[c] ||= []).push(i); has.add('tele'); }
      else if (c >= '4' && c <= '6') { L.kind[i] = K.BTELE; L.aux[i] = +c - 3; (btele[c] ||= []).push(i); has.add('btele'); }
      else if (!'@+*'.includes(c)) L.errors.push(`unknown tile '${c}' at ${x},${y}`);
    }
  }
  for (let i = 0; i < n; i++) if (L.target[i]) L.targets.push({ pos: i, col: L.target[i] - 1 });
  for (const [id, cells] of [...Object.entries(tele), ...Object.entries(btele)]) {
    if (cells.length !== 2) L.errors.push(`${id > '3' ? 'box ' : ''}teleporter ${id} needs exactly 2 tiles`);
    else { L.twin[cells[0]] = cells[1]; L.twin[cells[1]] = cells[0]; }
  }
  for (let i = 0; i < n; i++) { // each beam runs straight on, turning on deflectors, until a wall (it cannot loop: run
    if (L.emit[i] < 0) continue;  // backwards, every cell and direction leads back to the emitter)
    const cells = [], dirs = [];
    for (let d = L.emit[i], c = neighbour(L, i, d); c >= 0 && L.kind[c] !== K.WALL; c = neighbour(L, c, d)) {
      if (L.kind[c] === K.DEFLECT) d = TURN[L.aux[c]][d];
      cells.push(c); dirs.push(d); L.beamCell[c] = 1;
      if (L.kind[c] === K.DOOR) L.beamDoors = true;
    }
    L.beams.push(cells); L.beamDirs.push(dirs);
  }
  for (let i = 0; i < n; i++) {
    if (L.kind[i] !== K.BELT) continue;
    L.belts.push(i);
    const d = L.aux[i], feeds = []; // the directions of the belts next to this one that run into it (not head on)
    for (let di = 0; di < 4; di++) {
      const c = neighbour(L, i, di ^ 1);
      if (c >= 0 && L.kind[c] === K.BELT && L.aux[c] === di && di !== (d ^ 1)) feeds.push(di);
    }
    const sides = feeds.filter((di) => di !== d);
    // fed from behind: straight; fed from one side only: a curve; from both sides or none: straight
    L.beltFrom[i] = feeds.includes(d) ? d : sides.length === 1 ? sides[0] : -1;
    L.beltBack[i] = (L.beltFrom[i] >= 0 ? L.beltFrom[i] : d) ^ 1;
  }
  if (has.has('belt') || has.has('deflect')) { // a carry must always end: nothing may lead back round to itself
    const starts = [];
    for (let i = 0; i < n; i++) {
      if (L.kind[i] === K.BELT) starts.push([i, L.aux[i]]);
      else if (L.kind[i] === K.DEFLECT) for (let d = 0; d < 4; d++) starts.push([i, TURN[L.aux[i]][d]]);
    }
    for (const [i, d0] of starts) {
      const seen = new Set();
      for (let pos = i, d = d0; ;) {
        if (seen.has(pos * 4 + d)) { L.errors.push(`belts or deflectors at ${i % w},${(i / w) | 0} form a loop`); break; }
        seen.add(pos * 4 + d);
        const c = neighbour(L, pos, d), nd = c < 0 ? -1 : carryDir(L, c, d);
        if (nd < 0) break;
        pos = c; d = nd;
      }
      if (L.errors.length) break;
    }
  }
  if (L.start.p < 0) L.errors.push('no player');
  else if (inBeam(L, L.start, L.start.p)) L.errors.push('the player starts in a laser beam');

  if (!L.targets.length) L.errors.push('no targets');
  if (has.has('paint')) { // boxes can change colour: only the totals have to fit
    if (L.targets.length > L.start.bp.length) L.errors.push(`${L.targets.length} targets but ${L.start.bp.length} boxes`);
  } else {
    for (let col = 0; col < 4; col++) {
      const t = L.targets.filter((q) => q.col === col).length;
      const b = L.start.bc.filter((q) => q === col).length;
      if (t > b) L.errors.push(`colour ${col}: ${t} targets but ${b} boxes`);
    }
  }
  L.mech = [...has];
  return L;
}

// The cell next to c in direction d, -1 outside the map.
function neighbour(L, c, d) {
  const x = (c % L.w) + DX[d], y = ((c / L.w) | 0) + DY[d];
  return x < 0 || y < 0 || x >= L.w || y >= L.h ? -1 : y * L.w + x;
}
const DX = [0, 0, -1, 1], DY = [-1, 1, 0, 0];

// The direction something that arrived on cell c moving in direction d moves on in: ice keeps it, a belt sets it, a
// deflector turns it; -1 where it stops.
function carryDir(L, c, d) {
  const k = L.kind[c];
  return k === K.ICE ? d : k === K.BELT ? L.aux[c] : k === K.DEFLECT ? TURN[L.aux[c]][d] : -1;
}
const CARRY_EV = { [K.ICE]: 'slide', [K.BELT]: 'belt', [K.DEFLECT]: 'deflect' };

// The cells lit by laser beams in position S (null when the level has no lasers): a beam stops at a box and at a shut
// door (doors as the plates are held in S, the player's cell included).
export function litCells(L, S) {
  if (!L.beams.length) return null;
  const lit = new Uint8Array(L.n);
  const pr = L.beamDoors ? pressedPlates(L, S) : null;
  for (const cells of L.beams) {
    for (const c of cells) {
      if (S.bp.includes(c) || (pr && L.kind[c] === K.DOOR && !doorOpen(L, pr, c))) break;
      lit[c] = 1;
    }
  }
  return lit;
}

// Would the player standing on cell c be in a beam, the boxes and latched switches as in S? (The player may hold a
// plate down there, which opens or shuts a door a beam crosses.)
export function inBeam(L, S, c) {
  return !!L.beamCell[c] && litCells(L, { p: c, bp: S.bp, it: S.it })[c] === 1;
}

// Per plate letter (latching switches included): is any plate held (r[id]), and how many are held (r.count[id]).
// A latching switch counts once it is latched, or while something stands on it (it latches at the end of that move).
export function pressedPlates(L, S) {
  const r = [false, false, false];
  r.count = [0, 0, 0];
  for (let id = 0; id < 3; id++) {
    for (const c of L.plates[id]) if (c === S.p || S.bp.includes(c) || (L.kind[c] === K.LATCH && S.it.includes(c))) { r[id] = true; r.count[id]++; }
  }
  return r;
}

// Is the door on cell c open, with the plates held as in pr (from pressedPlates)?
export function doorOpen(L, pr, c) {
  const id = L.aux[c], m = L.dmode[c];
  return m === 0 ? pr[id] : m === 1 ? !pr[id] : pr.count[id] === L.plates[id].length;
}

// Pulls the player has left: magnets taken minus pulls made.
export function pullsHeld(L, S) {
  let n = -(S.pu ?? 0);
  for (const c of S.it) if (L.kind[c] === K.MAGNET) n++;
  return n;
}

// Keys the player carries: keys taken minus locks opened.
export function keysHeld(L, S) {
  let n = 0;
  for (const c of S.it) n += L.kind[c] === K.KEY ? 1 : L.kind[c] === K.LOCK ? -1 : 0;
  return n;
}

function canEnter(L, S, pr, c, di, isBox) {
  switch (L.kind[c]) {
    case K.KEY: case K.MAGNET: return !isBox || S.it.includes(c);
    case K.LOCK: return S.it.includes(c) || (!isBox && keysHeld(L, S) > 0);
    case K.WALL: return false;
    case K.HOLE: return isBox || S.fl.includes(c);
    case K.CRUMB: return isBox || !S.it.includes(c) || S.fl.includes(c);
    case K.DOOR: return doorOpen(L, pr, c);
    case K.ARROW: return L.aux[c] === di;
    case K.FENCE: return !isBox;
    case K.BELT: return !isBox || L.aux[c] !== (di ^ 1); // a box cannot be pushed against a belt
    default: return true;
  }
}

// Returns null when the move is blocked, else { state, ev }. di = direction index; di + 4 = a pull in that direction.
export function step(L, S, di) {
  const pull = di >= 4;
  if (pull) di -= 4;
  const [dx, dy] = DIRS[DIR_LIST[di]];
  const { w, h, kind } = L;
  const p = S.p;
  if (kind[p] === K.ARROW && L.aux[p] !== di) return null;
  if (kind[p] === K.BELT && L.beltBack[p] === di) return null; // no step back to where the belt the player stands on comes from
  const nx = (p % w) + dx, ny = ((p / w) | 0) + dy;
  if (nx < 0 || ny < 0 || nx >= w || ny >= h) return null;
  const n = ny * w + nx;
  const pr = pressedPlates(L, S);
  if (!canEnter(L, S, pr, n, di, false)) return null;
  const laser = L.beams.length > 0, beam = (bp, c) => laser && inBeam(L, { bp, it: S.it }, c);
  const crumble = kind[p] === K.CRUMB && !S.it.includes(p);
  if (crumble) S = { ...S, it: [...S.it, p].sort((a, b) => a - b) }; // walking off crumbling floor: it is a hole from now on

  let bp = S.bp, bc = S.bc, fl = S.fl;
  const ev = { from: p, walkEnd: n, to: n, box: null, push: false, slide: false, arrow: false, fill: false, door: false, invdoor: false, alldoor: false, teleport: false, fence: false, sticky: false, laser: false, paint: false, key: false, lock: false, belt: false, deflect: false, btele: false, crumble, latch: false, pull: false, magnet: false };

  const bi = bp.indexOf(n);
  let pu = S.pu ?? 0;
  if (pull) { // drag the box behind the player onto p
    const b = neighbour(L, p, di ^ 1), bj = b < 0 ? -1 : bp.indexOf(b);
    if (bi >= 0 || bj < 0 || L.sticky[b] || pullsHeld(L, S) <= 0 || !canEnter(L, S, pr, p, di, true)) return null;
    if (kind[b] === K.ARROW && L.aux[b] !== di) return null; // a box leaves a one-way gate only through its front
    if (kind[b] === K.DOOR && !doorOpen(L, pr, b)) return null; // a shut door holds the box it lifted
    const consumed = (kind[p] === K.HOLE || (kind[p] === K.CRUMB && S.it.includes(p))) && !S.fl.includes(p);
    const was = bc[bj];
    let color = was;
    bp = bp.slice(); bc = bc.slice();
    if (!consumed && L.paint[p] && L.paint[p] !== color) { color = bc[bj] = L.paint[p]; ev.paint = true; }
    ev.box = { from: b, to: p, color, was, consumed, path: [b, p], jump: -1 };
    ev.push = true; ev.pull = true;
    if (consumed) {
      fl = [...fl, p].sort((a, b) => a - b);
      bp.splice(bj, 1); bc.splice(bj, 1);
      ev.fill = true;
    } else bp[bj] = p;
    if (kind[b] === K.DOOR) ev[DOOR_MECH[L.dmode[b]]] = true;
    if (kind[p] === K.DOOR) ev[DOOR_MECH[L.dmode[p]]] = true;
    if (kind[p] === K.ARROW) ev.arrow = true;
    if (!consumed && L.sticky[p]) ev.sticky = true;
    if (beam(bp, n)) return null; // the player must not end up in a beam
    pu++;
  } else if (bi < 0 && beam(bp, n)) return null;
  else if (bi >= 0) {
    if (L.sticky[n]) return null; // stuck on a sticky target
    let cur = n, consumed = false, d = di;
    const bpath = [n];
    while (bpath.length <= L.n) { // the push, then sliding on ice and riding belts (the limit is a guard: belts cannot loop)
      const c = neighbour(L, cur, d);
      if (c < 0 || !canEnter(L, S, pr, c, d, true) || bp.includes(c)) break;
      if (cur !== n) ev[CARRY_EV[kind[cur]]] = true;
      cur = c; bpath.push(c);
      if ((kind[c] === K.HOLE || (kind[c] === K.CRUMB && S.it.includes(c))) && !S.fl.includes(c)) { consumed = true; break; }
      d = carryDir(L, c, d);
      if (d < 0) break;
    }
    if (cur === n) return null;
    let jump = -1; // a box teleporter moves the box on to its twin
    if (!consumed && kind[cur] === K.BTELE) { const t = L.twin[cur]; if (t >= 0 && t !== n && !bp.includes(t)) { jump = cur; cur = t; ev.btele = true; } }
    const was = bc[bi];
    let color = was;
    bp = bp.slice(); bc = bc.slice();
    if (!consumed && L.paint[cur] && L.paint[cur] !== color) { color = bc[bi] = L.paint[cur]; ev.paint = true; }
    ev.box = { from: n, to: cur, color, was, consumed, path: bpath, jump }; // color: the box's colour after the push, was: before it; path: the cells it crossed (up to the pad it jumped from, jump, or -1)
    ev.push = true;
    if (consumed) {
      fl = [...fl, cur].sort((a, b) => a - b);
      bp.splice(bi, 1); bc.splice(bi, 1);
      ev.fill = true;
    } else bp[bi] = cur;
    if (kind[cur] === K.DOOR) ev[DOOR_MECH[L.dmode[cur]]] = true;
    if (kind[n] === K.DOOR) ev[DOOR_MECH[L.dmode[n]]] = true;
    if (kind[cur] === K.ARROW) ev.arrow = true;
    if (!consumed && L.sticky[cur]) ev.sticky = true;
    if (beam(bp, n)) return null; // the player must not end up in a beam (the boxes as after the push)
  }

  let pos = n;
  if (kind[n] === K.ARROW) ev.arrow = true;
  if (kind[n] === K.DOOR) ev[DOOR_MECH[L.dmode[n]]] = true;
  if (kind[n] === K.FENCE) ev.fence = true;
  if (L.beamCell[n]) ev.laser = true;
  const path = [p, n];
  for (let d = di; path.length <= L.n;) { // sliding on ice, riding belts, turning on deflectors (the limit is a guard)
    d = carryDir(L, pos, d);
    if (d < 0) break;
    const c = neighbour(L, pos, d);
    if (c < 0 || !canEnter(L, S, pr, c, d, false) || bp.includes(c) || beam(bp, c)) break;
    ev[CARRY_EV[kind[pos]]] = true;
    pos = c; path.push(c);
    if (L.beamCell[c]) ev.laser = true;
    if (kind[c] === K.DOOR) ev[DOOR_MECH[L.dmode[c]]] = true;
    if (kind[c] === K.FENCE) ev.fence = true;
  }
  ev.walkEnd = pos; ev.path = path; // path: the cells the player crossed, from the start of the move to walkEnd
  let it = S.it;
  if ((kind[pos] === K.KEY || kind[pos] === K.LOCK || kind[pos] === K.MAGNET) && !it.includes(pos)) { // pick up the key or magnet / open the lock
    it = [...it, pos].sort((a, b) => a - b);
    ev[kind[pos] === K.KEY ? 'key' : kind[pos] === K.LOCK ? 'lock' : 'magnet'] = true;
  }
  const latch = (c) => { if (kind[c] === K.LATCH && !it.includes(c)) { it = [...it, c].sort((a, b) => a - b); ev.latch = true; } };
  if (ev.box && !ev.box.consumed) latch(ev.box.to); // the box latches a switch it ends on
  latch(pos);
  if (kind[pos] === K.TELE) {
    const t = L.twin[pos];
    if (t >= 0 && !bp.includes(t) && !beam(bp, t)) { pos = t; ev.teleport = true; if (L.beamCell[t]) ev.laser = true; }
  }
  ev.to = pos;
  let state = { p: pos, bp, bc, fl, it };
  if (pu) state.pu = pu;
  if (L.belts.length) {
    state = settle(L, state, ev);
    if (!state) return null; // the belts would carry a shield out of a beam, or the player into one
    ev.to = state.p;
  }
  return { state, ev };
}

// The first belt cell (in cell order) whose box or player could be carried on right now, or -1. pr: pressedPlates(L, S).
function moverOnBelt(L, S, pr = pressedPlates(L, S)) {
  for (const c of L.belts) {
    const isBox = c !== S.p;
    if (isBox && !S.bp.includes(c)) continue;
    const d = L.aux[c], x = neighbour(L, c, d);
    if (x < 0 || !canEnter(L, S, pr, x, d, isBox) || S.bp.includes(x)) continue;
    if (isBox ? x === S.p : inBeam(L, S, x)) continue;
    return c;
  }
  return -1;
}

// Belts keep running: after a move, whatever stands on a belt with its way on free is carried on, one at a time, the
// first belt cell (in cell order) first, until nothing can move (each carry can free or block another). A box carried
// on like this is like one carried after a push (it falls into a hole, jumps through a box teleporter, takes paint,
// latches a switch); the player like one riding a belt (picks up a key, teleports). Plates and beams count as they
// are before each carry. Returns the new state, or null when the player ends up in a beam. Adds what moved to
// ev.carried: { from, to, path, color, was, consumed, jump } for a box, { player: true, from, to, path, end } for the
// player (end: where the ride ended, to: after a teleporter).
export function settle(L, S, ev = null) {
  for (let guard = 0; guard <= L.n * 4; guard++) {
    const pr = pressedPlates(L, S);
    const c = moverOnBelt(L, S, pr);
    if (c < 0) break;
    const { kind } = L;
    const path = [c];
    let cur = c, d = L.aux[c];
    if (c === S.p) { // the player rides on
      for (; path.length <= L.n;) {
        const x = neighbour(L, cur, d);
        if (x < 0 || !canEnter(L, S, pr, x, d, false) || S.bp.includes(x) || inBeam(L, S, x)) break;
        cur = x; path.push(x);
        if (ev) { if (L.beamCell[x]) ev.laser = true; if (kind[x] === K.DOOR) ev[DOOR_MECH[L.dmode[x]]] = true; if (kind[x] === K.FENCE) ev.fence = true; }
        d = carryDir(L, x, d);
        if (d < 0) break;
      }
      let it = S.it, pos = cur;
      const e = { player: true, from: c, to: cur, end: cur, path, key: false, lock: false, magnet: false, teleport: false };
      if ((kind[pos] === K.KEY || kind[pos] === K.LOCK || kind[pos] === K.MAGNET) && !it.includes(pos)) {
        it = [...it, pos].sort((a, b) => a - b);
        e[kind[pos] === K.KEY ? 'key' : kind[pos] === K.LOCK ? 'lock' : 'magnet'] = true;
      }
      if (kind[pos] === K.LATCH && !it.includes(pos)) { it = [...it, pos].sort((a, b) => a - b); if (ev) ev.latch = true; }
      if (kind[pos] === K.TELE) {
        const t = L.twin[pos];
        if (t >= 0 && !S.bp.includes(t) && !inBeam(L, S, t)) { pos = t; e.teleport = true; }
      }
      e.to = pos;
      S = { ...S, p: pos, it };
      if (ev) {
        ev.belt = true;
        for (const k of ['key', 'lock', 'magnet', 'teleport']) if (e[k]) ev[k] = true;
        (ev.carried ||= []).push(e);
      }
      continue;
    }
    // a box rides on
    const bi = S.bp.indexOf(c);
    let consumed = false;
    for (; path.length <= L.n;) {
      const x = neighbour(L, cur, d);
      if (x < 0 || !canEnter(L, S, pr, x, d, true) || S.bp.includes(x) || x === S.p) break;
      if (ev && cur !== c) ev[CARRY_EV[kind[cur]]] = true;
      cur = x; path.push(x);
      if ((kind[x] === K.HOLE || (kind[x] === K.CRUMB && S.it.includes(x))) && !S.fl.includes(x)) { consumed = true; break; }
      d = carryDir(L, x, d);
      if (d < 0) break;
    }
    let jump = -1;
    if (!consumed && kind[cur] === K.BTELE) { const t = L.twin[cur]; if (t >= 0 && t !== S.p && !S.bp.includes(t)) { jump = cur; cur = t; } }
    const bp = S.bp.slice(), bc = S.bc.slice(), was = bc[bi];
    let color = was, fl = S.fl, it = S.it;
    if (!consumed && L.paint[cur] && L.paint[cur] !== color) color = bc[bi] = L.paint[cur];
    if (consumed) { fl = [...fl, cur].sort((a, b) => a - b); bp.splice(bi, 1); bc.splice(bi, 1); }
    else bp[bi] = cur;
    if (!consumed && kind[cur] === K.LATCH && !it.includes(cur)) it = [...it, cur].sort((a, b) => a - b);
    if (ev) {
      ev.belt = true;
      if (jump >= 0) ev.btele = true;
      if (color !== was) ev.paint = true;
      if (it !== S.it) ev.latch = true;
      if (!consumed && L.sticky[cur]) ev.sticky = true;
      for (const k of [c, cur]) if (kind[k] === K.DOOR) ev[DOOR_MECH[L.dmode[k]]] = true;
      if (kind[cur] === K.ARROW) ev.arrow = true;
      (ev.carried ||= []).push({ from: c, to: cur, path, color, was, consumed, jump });
    }
    S = { ...S, bp, bc, fl, it };
  }
  return inBeam(L, S, S.p) ? null : S;
}

// Was move di refused only because the player would end up in a laser beam (a box or a door that opens letting the
// beam through, or the player walking into it)? Returns { cell, bp, it }: where the beam would hit the player and the
// position the beams are drawn for then (bp, it), or null when the move is possible or blocked by something else.
export function laserRefusal(L, S, di) {
  if (!L.beams.length || step(L, S, di)) return null;
  const r = step({ ...L, beams: [], beamCell: new Uint8Array(L.n), beamDoors: false }, S, di); // the rules without lasers
  if (!r) return null;
  const T = r.state, n = r.ev.path[1];
  return { cell: inBeam(L, T, n) ? n : T.p, bp: T.bp, it: T.it };
}

export function isWon(L, S) {
  if (L.exits.length && !L.exit[S.p]) return false;
  for (const t of L.targets) {
    let ok = false;
    for (let i = 0; i < S.bp.length; i++) if (S.bp[i] === t.pos && S.bc[i] === t.col) { ok = true; break; }
    if (!ok) return false;
  }
  return true;
}

export function stateKey(S) {
  const boxes = S.bp.map((q, i) => q * 4 + S.bc[i]).sort((a, b) => a - b).join(',');
  return S.p + '|' + boxes + '|' + S.fl.join(',') + '|' + S.it.join(',') + (S.pu ? '|' + S.pu : '');
}

// Star rating from the number of moves versus the optimal ("par") number of moves.
export function starLimits(par) {
  return {
    three: par + Math.max(1, Math.round(par * 0.2)),
    two: par + Math.max(3, Math.round(par * 0.6)),
  };
}
export function starsFor(moves, par) {
  const l = starLimits(par);
  return moves <= l.three ? 3 : moves <= l.two ? 2 : 1;
}
