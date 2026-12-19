// The campaign: built by tools/bubbles/build-levels.mjs (docs/bubbles-generator.md), in play order: 17 chapters (the
// basics, each special, the fireflies, the power meter; three levels built by hand, then generated ones), then 75 waves
// of 25 levels with every special mixed. The solutions are not shipped (tools/bubbles/levels/solutions.json).
import data from '../../../server/internal/catalog/data/bubbles.json';
import { LABELS } from './core/tiers.js';

export type BubbleLevel = {
  id: string; cols: number; seed: number; rows: string[]; shots: number; par: number;
  tier: number; label: string;
  /** a way to clear it in par shots (levels of the Workshop and the server; the campaign's are kept apart) */
  solution?: { deg: number; swap: boolean }[];
  /** the best score known (the solver's and simulated players'), and the points for two and three stars */
  points?: number; stars?: number[];
  /** the campaign chapter: basics, a special (core/features.js CHAPTERS), firefly, powers, or mixed (a wave) */
  chapter?: string;
  /** the wave of a mixed level (1 to 75) */
  wave?: number;
  /** 'fireflies': free them all instead of clearing the board */
  goal?: string;
  /** the power meter */
  powers?: boolean;
  /** an Endless level made with "Play custom": its settings, so "New level" after it makes another like it */
  custom?: { difficulty: string; feats: string[] };
  /** flat pegs [x1, y1, x2, y2], from the top of the screen (core/engine.js) */
  pegs?: number[][];
  /** how wide a search found par (tools/bubbles/build-levels.mjs) */
  beam?: number;
  /** the generator's quality score (0 to 1) */
  q?: number;
  /** Endless levels: their number in the player's list */
  n?: number;
};

/** The levels, each with the label of its tier. */
export const LEVELS: BubbleLevel[] = (data as Omit<BubbleLevel, 'label'>[]).map((l) => ({ ...l, label: LABELS[l.tier - 1] }));
