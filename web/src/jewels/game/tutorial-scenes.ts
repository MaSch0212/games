// The scenes of Jewels' help: small real boards and the moves that show a rule. The seed decides what falls in, so each
// shows its rule and little else (scenes.test.ts plays them all).
import type { Goals, Move } from '../levels';

/** refused: two jewels that cannot be swapped; the scene tries it first and shows a red cross. */
export type Scene = { rows: string[]; frost?: string[]; seed: number; turn?: boolean; goals?: Goals; moves: Move[]; refused?: { a: number; b: number } };
const swap = (a: number, b: number): Move => ({ kind: 'swap', a, b }), turn = (at: number): Move => ({ kind: 'turn', at });
const FREE = '*.*.*.*.*.*.', BOARD = [FREE, FREE, FREE, FREE, FREE];
const with_ = (rows: Record<number, string>) => BOARD.map((r, i) => rows[i] ?? r);

export const SCENES: Record<string, Scene> = {
  swap: { rows: BOARD, seed: 2, moves: [swap(11, 17), swap(13, 19)] },
  no: { rows: BOARD, seed: 2, moves: [], refused: { a: 14, b: 15 } },
  cascade: { rows: BOARD, seed: 4, moves: [swap(10, 11)] },
  win: { rows: BOARD, seed: 4, moves: [swap(10, 11)] },
  ember: { rows: BOARD, seed: 20, moves: [swap(9, 10), swap(3, 9)] },
  thunder: { rows: BOARD, seed: 12, moves: [swap(13, 14), swap(7, 8)] },
  prism: { rows: with_({ 2: '*.*.b.*.*.*.', 3: 'b.b.*.b.b.*.' }), seed: 1, moves: [swap(14, 20), swap(20, 21)] },
  prismTurn: { rows: with_({ 2: '*.*.b.*.*.*.', 3: 'b.b.*.b.b.*.' }), turn: true, seed: 28, moves: [turn(14), turn(14)] },
  aurora: { rows: with_({ 2: '*.*.d.*.*.*.', 3: 'd.d.*.d.d.d.' }), seed: 3, moves: [swap(20, 26), swap(21, 27)] },
  pair: { rows: with_({ 2: '*.*.abce*.*.' }), seed: 1, moves: [swap(8, 14)] },
  collect: { rows: BOARD, seed: 3, moves: [swap(13, 19), swap(1, 7)] },
  frost: { rows: BOARD, frost: ['000000', '000000', '011110', '011110', '000000'], seed: 2, moves: [swap(18, 19), swap(21, 22)] },
  chain: { rows: with_({ 2: '*.*.*x*x*.*.' }), seed: 1, moves: [swap(16, 22), swap(26, 27)] },
  chainHeld: { rows: with_({ 2: '*.*.*x*x*.*.' }), seed: 1, moves: [], refused: { a: 14, b: 8 } },
  stone: { rows: with_({ 3: '*.*.S2S2*.*.' }), seed: 20, moves: [swap(12, 13), swap(13, 14)] },
  keys: { rows: with_({ 3: '*.*.K.*.*.*.' }), seed: 5, moves: [swap(14, 15), swap(26, 27)] },
  fuse: { rows: with_({ 2: '*.*.*.*C*.*.' }), seed: 2, moves: [swap(11, 17), swap(21, 22)] },
  turn: { rows: BOARD, turn: true, seed: 2, moves: [turn(0), turn(10)] },
  rush: { rows: with_({ 2: '*.*.*.*t*.*.' }), seed: 5, moves: [swap(2, 3)] },
  whirl: { rows: with_({ 2: '*.*.*C*.*.*.' }), turn: true, seed: 4, moves: [turn(20)] },
  lantern: { rows: with_({ 4: '*.*.*l*.*.*.' }), seed: 2, moves: [swap(11, 17), swap(21, 22), swap(7, 13)] },
  treasure: { rows: with_({ 3: '*.*.T2*.*.*.' }), seed: 5, moves: [swap(14, 15), swap(26, 27)] },
  puzzle: { rows: ['____b.______', '____a.a.b.__', 'a.a.b.a.a.__'], seed: 1, goals: { clear: true }, moves: [swap(10, 16), swap(14, 15)] },
};

/** The pages of a feature in the help, each a scene with its line (`page.<scene>`); one not listed has the scene of its name. */
const PAGES: Record<string, string[]> = { specials: ['ember', 'thunder', 'prism', 'aurora', 'pair'], chain: ['chainHeld', 'chain'] };
/** Where jewels turn, nobody swaps two special ones, and a Prism goes off by being turned. */
const TURNING: Record<string, string[]> = { specials: ['ember', 'thunder', 'prismTurn', 'aurora'] };
export const pagesOf = (feature: string, turn = false) => (turn && TURNING[feature]) || (PAGES[feature] ?? [feature]);
