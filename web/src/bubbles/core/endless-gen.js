// Bubbles Endless mode: one generated level of a chosen difficulty. Tries candidates (core/tiers.js) from random
// seeds until one is classified as the target tier, or the time is up: then the closest one found.
import { LABELS, candidate } from './tiers.js';

export const DIFFICULTIES = ['mixed', 'easy', 'medium', 'hard', 'expert', 'master'];
/** How often "mixed" picks each tier. */
const MIXED = [0.12, 0.25, 0.3, 0.2, 0.13];

/** The tier to aim for (1-5). */
export function targetTier(random, difficulty) {
  const i = DIFFICULTIES.indexOf(difficulty);
  if (i > 0) return i;
  let u = random();
  for (let t = 0; t < MIXED.length; t++) { u -= MIXED[t]; if (u < 0) return t + 1; }
  return 3;
}

/**
 * A level for `target`, within `budgetMs`: { cols, seed, rows, shots, par, score, tier, label, solution, exact }.
 * `seed0` picks where the seeds start (random by default). Null if nothing could be solved in time.
 * @param {{ target: number, budgetMs?: number, seed0?: number, onProgress?: (tries: number) => void }} opts
 */
export function generateLevel({ target, budgetMs = 6000, seed0, onProgress }) {
  const until = Date.now() + budgetMs;
  let seed = (seed0 ?? Math.floor(Math.random() * 2 ** 31)) >>> 0, best = null, tries = 0;
  do {
    seed = (seed + 1) >>> 0;
    tries++;
    const lv = candidate(target, seed);
    onProgress?.(tries);
    if (!lv) continue;
    if (lv.tier === target) return { ...lv, label: LABELS[lv.tier - 1], exact: true };
    if (!best || Math.abs(lv.tier - target) < Math.abs(best.tier - target)) best = lv;
  } while (Date.now() < until);
  return best && { ...best, exact: false };
}
