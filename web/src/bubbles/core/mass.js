// Bubbles: structure helpers on an engine board (L from loadLevel, cells a Uint8Array), for placing special bubbles.
// No randomness.
//   fallAfter(set)  what no longer hangs from the ceiling once the cells of `set` are gone (the "mass" of the set)
//   depths()        how many bubbles lie between a cell and the open space a shot can reach (0: on the frontier)
import { BOMB_R, cellX, cellY, CLOUD, colorOf, isLock, STONE, WILD } from './engine.js';

export const rowOf = (L, i) => Math.floor(i / L.W);

/** Cells that fall when `gone` (a Set of cells) is removed: { n (not stones), stones, cells }. */
export function fallAfter(L, cells, gone) {
  const hang = new Uint8Array(L.N), stack = [];
  for (let c = 0; c < L.W; c++) if (cells[c] && !gone.has(c)) { hang[c] = 1; stack.push(c); }
  for (let i = L.W; i < L.N; i++) if ((cells[i] === CLOUD || isLock(cells[i])) && !gone.has(i)) { hang[i] = 1; stack.push(i); } // clouds and locks hold
  while (stack.length) {
    const i = stack.pop();
    for (let k = 0; k < 6; k++) {
      const j = L.nb[i * 6 + k];
      if (j >= 0 && !hang[j] && cells[j] && !gone.has(j)) { hang[j] = 1; stack.push(j); }
    }
  }
  let n = 0, stones = 0;
  const out = [];
  for (let i = 0; i < L.N; i++) if (cells[i] && !hang[i] && !gone.has(i)) { out.push(i); if (cells[i] === STONE) stones++; else n++; }
  return { n, stones, cells: out };
}

/** What a removal of `set` clears: popped (not stones, in the set) and fallen. */
export function clearValue(L, cells, set) {
  let pop = 0;
  for (const i of set) if (cells[i] && cells[i] !== STONE) pop++;
  const f = fallAfter(L, cells, set);
  return { pop, fall: f.n + f.stones, total: pop + f.n + f.stones };
}

/** The same-colour group of cell i (rainbows pass, as in the engine); `skip` counts as empty. */
export function groupAt(L, cells, i, skip = -1) {
  const color = colorOf(cells[i]);
  if (!color) return [];
  const seen = new Set([i]), g = [i];
  for (let q = 0; q < g.length; q++) {
    for (let k = 0; k < 6; k++) {
      const j = L.nb[g[q] * 6 + k];
      if (j >= 0 && j !== skip && !seen.has(j) && (colorOf(cells[j]) === color || cells[j] === WILD)) { seen.add(j); g.push(j); }
    }
  }
  return g;
}

/** All colour groups [{ color, cells }] and a cell -> group index map. */
export function allGroups(L, cells) {
  const id = new Int32Array(L.N).fill(-1), groups = [];
  for (let i = 0; i < L.N; i++) {
    const c = colorOf(cells[i]);
    if (!c || id[i] >= 0) continue;
    const g = [i];
    id[i] = groups.length;
    for (let q = 0; q < g.length; q++) {
      for (let k = 0; k < 6; k++) {
        const j = L.nb[g[q] * 6 + k];
        if (j >= 0 && id[j] < 0 && colorOf(cells[j]) === c) { id[j] = groups.length; g.push(j); }
      }
    }
    groups.push({ color: c, cells: g });
  }
  return { groups, id };
}

/**
 * The depth of every cell with a bubble: 0 when it touches the open space a shot can reach (the empty cells joined to
 * the space below the lowest bubble), else 1 + the least depth of a neighbour. -1: empty.
 */
export function depths(L, cells) {
  const open = new Uint8Array(L.N), stack = [];
  let low = 0;
  for (let i = 0; i < L.N; i++) if (cells[i]) low = rowOf(L, i);
  const start = Math.min(L.H - 1, low + 1);
  for (let c = 0; c < L.rowW(start); c++) { const i = start * L.W + c; if (!cells[i]) { open[i] = 1; stack.push(i); } }
  while (stack.length) {
    const i = stack.pop();
    for (let k = 0; k < 6; k++) { const j = L.nb[i * 6 + k]; if (j >= 0 && !open[j] && !cells[j] && L.valid[j]) { open[j] = 1; stack.push(j); } }
  }
  const d = new Int32Array(L.N).fill(-1), q = [];
  for (let i = 0; i < L.N; i++) {
    if (!cells[i]) continue;
    for (let k = 0; k < 6; k++) { const j = L.nb[i * 6 + k]; if (j >= 0 && open[j]) { d[i] = 0; q.push(i); break; } }
  }
  for (let h = 0; h < q.length; h++) {
    const i = q[h];
    for (let k = 0; k < 6; k++) { const j = L.nb[i * 6 + k]; if (j >= 0 && cells[j] && d[j] < 0) { d[j] = d[i] + 1; q.push(j); } }
  }
  return d;
}

/** The cells a big bomb at `i` pops (not stones). */
export function bombSet(L, cells, i) {
  const x = cellX(L, i), y = cellY(L, i), out = new Set([i]), r = rowOf(L, i);
  for (let rr = Math.max(0, r - 4); rr <= r + 4 && rr < L.H; rr++) {
    for (let c = 0; c < L.rowW(rr); c++) {
      const j = rr * L.W + c;
      if (cells[j] && cells[j] !== STONE && Math.hypot(cellX(L, j) - x, cellY(L, j) - y) <= BOMB_R) out.add(j);
    }
  }
  return out;
}

/** Cell i and the neighbours of it that hold a bubble (what a blast there pops). */
export function ring(L, cells, i) {
  const out = new Set([i]);
  for (let k = 0; k < 6; k++) { const j = L.nb[i * 6 + k]; if (j >= 0 && cells[j]) out.add(j); }
  return out;
}

/** The bubbles on the board that are not stones. */
export function countBubbles(L, cells) {
  let n = 0;
  for (let i = 0; i < L.N; i++) if (cells[i] && cells[i] !== STONE) n++;
  return n;
}
