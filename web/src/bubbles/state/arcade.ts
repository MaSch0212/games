// Bubbles Zen and Rush on this device (shared/mode-scores.ts): Zen's points add up, Rush counts its longest run in ms.
import { createModeScores } from '../../shared/mode-scores';
import { onAccountScores, submitScore, type ScoreDay } from '../../shared/scores';
import { synced } from '../../shared/synced';

/** A Zen board as core/arcade.js boardRows and restoreBoard keep it. */
export type SavedBoard = { rows: string[]; rng: number; wait?: number; seg: number; cur: number; next: number; shots: number; points: number; tier: number };

export function createArcade(storage?: Storage, send = submitScore) {
  const scores = createModeScores<'zen' | 'rush', SavedBoard>('bubbles', 'games.bubbles.arcade.v1', { zen: 'sum', rush: 'best' }, storage, send);
  return {
    /** All Zen points, every day together. */
    zenTotal: () => scores.total('zen'),
    zenBoard: () => scores.board('zen'),
    /** Points earned now, and the board after it. */
    addZen: (points: number, board: SavedBoard) => scores.add('zen', points, board),
    clearZenBoard: () => scores.keep('zen', null),
    merge: (days: ScoreDay[]) => scores.merge(days),
    rushBest: () => scores.best('rush'),
    /** A Rush run that lasted `ms`. Returns whether it beat the best. */
    recordRush: (ms: number) => scores.record('rush', ms),
  };
}

export const arcade = createArcade();
onAccountScores((days) => { if (arcade.merge(days)) synced(); });

/** A time in ms as m:ss (h:mm:ss from an hour). */
export function clock(ms: number) {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
