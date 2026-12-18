// Bubbles: the tutorial's scenes as tiny real levels (game/TutorialScene.tsx plays them with the game's renderer). Each
// is a few rows on a narrow board with a short screen (`view` rows above the cannon), the bubbles in the cannon, and
// what happens: a shot at a cell (the angle is found by tracing, so it is what the real game would do), a swap, or the
// win's celebration. Plain JS: core/engine.js only, so a test can check every scene.
import { initialState, loadLevel, SHOT_BONUS, trace } from '../core/engine.js';

/**
 * The scene's board: 9 bubbles wide (the real game: 11; narrower leaves no room for the bubble waiting beside the
 * cannon), 7 rows of screen, the lowest bubble kept on row 2. The scenes are written 7 wide: a column is added on each
 * side (a full top row gets a bubble there that matches nothing near it), so shots and pegs move one to the right.
 */
const BOARD = { cols: 9, view: 7, low: 2, shots: 9 };

/**
 * rows: the level (engine characters); cur, next: in the cannon; steps: { at: [col, row], via?: 'wall' | 'peg' } a
 * shot landing in that cell, 'swap', or 'party' (the win's bubbles flying up).
 *
 * A shot may also be fired at an angle (`deg`) and be a power-up (`power`); goal: the level's goal, powers and
 * charges: the power meter is on with that many charges.
 *
 * @typedef {{ at?: [number, number], via?: 'wall' | 'peg', deg?: number, power?: string }} Shot
 * @typedef {{ rows: string[], pegs?: number[][], cur: number, next: number, steps: (Shot | 'swap' | 'party')[], goal?: string, powers?: boolean, charges?: number, meter?: number }} Scene
 * @type {Record<string, Scene>}
 */
export const SCENES = {
  match: { rows: ['2311452', '4....5'], cur: 1, next: 3, steps: [{ at: [2, 1] }] },
  drop: { rows: ['1124532', '4.....', '66.....'], cur: 1, next: 2, steps: [{ at: [1, 1] }] },
  swap: { rows: ['3412245', '2....5'], cur: 1, next: 2, steps: ['swap', { at: [3, 1] }] },
  bounce: { rows: ['1145236', '.....3'], cur: 1, next: 4, steps: [{ at: [0, 1], via: 'wall' }] },
  tall: { rows: ['3425163', '514326', '2635142', '431562', '2514362', '.11...'], cur: 1, next: 4, steps: [{ at: [2, 6] }] },
  stars: { rows: ['..11...'], cur: 1, next: 1, steps: [{ at: [1, 1] }, 'party'] },
  stone: { rows: ['2311452', '..S...'], cur: 1, next: 3, steps: [{ at: [1, 1] }] },
  blast: { rows: ['3245132', '24BB36', '5.....4'], cur: 1, next: 4, steps: [{ at: [2, 2] }] },
  breaker: { rows: ['3425634', '35a1.4'], cur: 1, next: 3, steps: [{ at: [3, 2] }] },
  wild: { rows: ['2213345', '.W....'], cur: 1, next: 4, steps: [{ at: [2, 1] }] },
  bomb: { rows: ['3245613', '24X536', '1.....'], cur: 2, next: 4, steps: [{ at: [3, 2] }] },
  pegs: { rows: ['3411452', '4....5'], pegs: [[5.2, 2, 5.6, 3.4]], cur: 1, next: 3, steps: [{ at: [1, 1], via: 'peg' }] },
  cloud: { rows: ['3245132', '..C...', '..6....', '.66...'], cur: 1, next: 4, steps: [{ at: [3, 1] }] },
  // a shot away from it: its line turns from across to a slant; the next shot beside it pops the slant
  'turn-turns': { rows: ['3245132', '24H536'], cur: 1, next: 4, steps: [{ at: [0, 2] }, { at: [2, 2] }] },
  turn: { rows: ['3245132', '24H536', '.1..2..'], cur: 4, next: 3, steps: [{ at: [2, 2] }] },
  // a shot beside the 2 pops it; the 1 runs out with that shot and turns to stone
  countdown: { rows: ['3211452', '.Á..À.'], cur: 1, next: 3, steps: [{ at: [1, 2] }] },
  chameleon: { rows: ['2311452', '..Ē...'], cur: 2, next: 1, steps: [{ at: [0, 1] }, { at: [1, 1] }] }, // 4, then 1
  // the 1s pop beside the ice: the two blocks of 4 melt together
  ice: { rows: ['2311452', '...\u012b\u012b.'], cur: 1, next: 3, steps: [{ at: [2, 1] }] },
  // the glass bubble beside the shot takes its colour
  clear: { rows: ['2311452', '...G..'], cur: 1, next: 3, steps: [{ at: [2, 1] }] },
  // the shot lands beside the paint bucket: it splashes the shot's colour two cells around; the next shot pops it all
  paint: { rows: ['2453624', '34\u013a563', '.5.4...'], cur: 1, next: 1, steps: [{ at: [2, 2] }, { at: [4, 2] }] },
  // the 1s pop beside the lock: it stays, and so does what hangs from it
  lock: { rows: ['..11...', '.\u01341..', '.44....'], cur: 1, next: 3, steps: [{ at: [3, 1] }] },
  // the key pops with the 1s: the lock of its colour opens
  key: { rows: ['23\u012e1452', '....\u0134.'], cur: 1, next: 3, steps: [{ at: [2, 1] }] },
  // the 1s pop and cut the firefly loose: it flies to a bubble of its colour
  'firefly-fly': { rows: ['3311452', '..\u0143...', '.......'], cur: 1, next: 3, goal: 'fireflies', steps: [{ at: [1, 1] }] },
  // the firefly pops free: that wins, whatever is left
  firefly: { rows: ['23\u01401452', '4....5'], cur: 1, next: 3, goal: 'fireflies', steps: [{ at: [2, 1] }] },
  // the 1s pop and what hung from them falls: it fills the power meter, and a power-up is ready
  powers: { rows: ['1124532', '4.....', '66.....'], cur: 1, next: 2, powers: true, meter: 10, steps: [{ at: [1, 1] }] },
  // a blast shot goes off where it lands: all six around it pop
  'power-blast': { rows: ['3245132', '24.536', '6.....'], cur: 1, next: 2, powers: true, charges: 1, steps: [{ at: [2, 1], power: 'blast' }] },
  // a rainbow shot takes the colour of the biggest group it touches, and the groups of two around it along
  'power-wild': { rows: ['2244335', '.4....'], cur: 1, next: 2, powers: true, charges: 1, steps: [{ at: [3, 1], power: 'wild' }] },
  // a fireball straight up burns the bubble everything hangs from: the rest falls
  'power-fire': { rows: ['...4...', '.3333.', '..2.2..'], cur: 1, next: 2, powers: true, charges: 1, steps: [{ deg: 90, power: 'fire' }] },
};

/**
 * The stars card's meter: its marks, and the bubbles left in the cannon that fly up at the win, `each` points apiece
 * (as SHOT_BONUS in a level): the shot alone earns no star, the first bubble the first, the last the third.
 */
export const METER = { one: 300, two: 800, three: 1300, left: 3, each: SHOT_BONUS };

/** The level of scene `id`, and its first state (the cannon loaded as the scene says). */
export function sceneLevel(id) {
  const sc = SCENES[id];
  const side = (near) => String([2, 3, 4, 5, 6, 1].find((c) => c !== sc.cur && !near.includes(String(c))));
  const rows = sc.rows.map((r, k) => {
    if (k || r[0] === '.') return `.${r}.`; // (a top row that leaves its ends empty keeps them empty)
    const below = sc.rows[1] ?? '';
    return side(r[0] + below[0]) + r + side(r[r.length - 1] + below[below.length - 1]);
  });
  const pegs = sc.pegs?.map(([x1, y1, x2, y2]) => [x1 + 1, y1, x2 + 1, y2]);
  const L = loadLevel({ ...BOARD, rows, pegs, ...(id === 'tall' ? { low: 3 } : {}), ...(sc.goal ? { goal: sc.goal } : {}), ...(sc.powers ? { powers: true } : {}) });
  return { L, st: { ...initialState(L), cur: sc.cur, next: sc.next, ...(sc.charges ? { charges: sc.charges } : {}), ...(sc.meter ? { meter: sc.meter } : {}) } };
}

/**
 * The pages of a feature's card in the help, each a scene with its own line (strings: `page.<scene>`, the first page
 * `feat.<feature>.text`); a feature not listed has one page, its scene of the same name.
 */
export const PAGES = {
  powers: ['powers', 'power-blast', 'power-fire', 'power-wild'],
  key: ['lock', 'key'],
  turn: ['turn', 'turn-turns'],
  firefly: ['firefly', 'firefly-fly'],
};
/** @param {string} f @returns {string[]} */
export const pagesOf = (f) => /** @type {Record<string, string[]>} */ (PAGES)[f] ?? [f];

/** Cell [col, row] of a scene as written, on its board. */
export const cellOf = ([col, row]) => /** @type {[number, number]} */ ([col + 1, row]);

/**
 * The angle that lands a shot in cell [col, row] (through a wall or off a peg when `via` says so), or null: the middle
 * of the widest run of angles that do, so it holds up.
 */
/** @param {any} L @param {any} st @param {[number, number]} at @param {'wall' | 'peg'} [via] */
export function aimAt(L, st, [col, row], via) {
  const want = row * L.W + col;
  let best = null, run = null;
  for (let d = 12; d <= 168; d += 0.1) {
    const tr = trace(L, st, d);
    const ok = tr.cell === want && (via === 'peg' ? tr.path.some((p) => p.peg) : via === 'wall' ? tr.path.length > 2 : tr.path.length === 2);
    if (ok) { if (!run) run = [d, d]; else run[1] = d; }
    if ((!ok || d + 0.1 > 168) && run) { if (!best || run[1] - run[0] > best[1] - best[0]) best = run; run = null; }
  }
  return best ? (best[0] + best[1]) / 2 : null;
}
