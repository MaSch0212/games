// Jewels' campaign, bundled into the app (server/internal/catalog/data/jewels.json, made by tools/jewels/build-levels.mjs).
import data from '../../../server/internal/catalog/data/jewels.json';

export type Move = { kind: 'swap'; a: number; b: number } | { kind: 'turn'; at: number };
export type Goals = { points?: number; collect?: Record<string, number>; frost?: boolean; keys?: boolean; lanterns?: number; treasure?: boolean; clear?: boolean };
export type JewelLevel = {
  id: string; chapter?: string; rows: string[]; frost?: string[]; colors: number; seed: number; turn?: boolean; goals: Goals;
  moves: number; par: number; stars: number[]; tier: number; label: string; features: string[]; solution: Move[];
};
export const LEVELS = data as unknown as JewelLevel[];
