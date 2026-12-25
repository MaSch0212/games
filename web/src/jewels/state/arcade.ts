// Jewels' modes on this device (shared/mode-scores.ts): Zen's points add up, the others count their best run. The board
// of a run is kept as core/arcade.js packRun gives it (Rush runs against the clock and is not kept).
import { createModeScores } from '../../shared/mode-scores';
import { onAccountScores } from '../../shared/scores';
import { synced } from '../../shared/synced';

export type Mode = 'classic' | 'zen' | 'rush' | 'whirl' | 'lanterns' | 'dig';
export type SavedRun = { mode: string; cells: string; rng: number; moves: number; points: number; lanterns?: number; depth?: number };

export const arcade = createModeScores<Mode, SavedRun>('jewels', 'games.jewels.arcade.v1', { classic: 'best', zen: 'sum', rush: 'best', whirl: 'best', lanterns: 'best', dig: 'best' });
onAccountScores((days) => { if (arcade.merge(days)) synced(); });
