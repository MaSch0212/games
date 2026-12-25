// Jewels' campaign, bundled into the app (server/internal/catalog/data/jewels.json, made by tools/jewels/build-levels.mjs).
import data from '../../../server/internal/catalog/data/jewels.json';

export type Move = { kind: 'swap'; a: number; b: number } | { kind: 'turn'; at: number };
export type Goals = { points?: number; collect?: Record<string, number>; frost?: boolean; keys?: boolean; lanterns?: number; treasure?: boolean; stones?: boolean; chains?: boolean; clear?: boolean };
/** craft: how many special jewels to make with own moves for the Gem Cutter badge (0: the level has none). */
export type JewelLevel = {
  id: string; chapter?: string; rows: string[]; frost?: string[]; colors: number; seed: number; turn?: boolean; goals: Goals;
  moves: number; craft: number; stars: number[]; tier: number; label: string; features: string[]; solution: Move[];
};
export const LEVELS = data as unknown as JewelLevel[];
