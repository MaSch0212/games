// Bubbles Endless mode (shared/levels/endless-store.ts): levels with special bubbles, made by core/endless-gen.js.
import { askNew, createEndlessStore, type NewLevel, type WorkerLike } from '../../shared/levels/endless-store';
import { CUSTOM, generateLevel, targetTier } from '../core/endless-gen.js';
import type { BubbleLevel } from '../levels';

export type Difficulty = 'mixed' | 'easy' | 'medium' | 'hard' | 'expert' | 'master';
/** A choice made by hand: the difficulty and the special bubbles it may have (core/endless-gen.js CUSTOM; none: plain bubbles). */
export type Custom = { difficulty: Difficulty; feats: string[] };

const spawnWorker = (): WorkerLike => new Worker(new URL('../workers/endless-worker.js', import.meta.url), { type: 'module' });

export const createEndless = (storage?: Storage, spawn: () => WorkerLike = spawnWorker, workers?: number) => createEndlessStore<BubbleLevel, Custom>({
  key: 'games.bubbles.endless.v1', features: CUSTOM, spawn, generate: generateLevel,
  ask: (how: Custom | NewLevel) => ('range' in how ? { choice: null, ...askNew(how) } : { target: targetTier(Math.random, how.difficulty), choice: [...how.feats] }),
  // (the special bubbles of the last "Play custom", which was there then, wait under "Only my pick")
  before: (stored) => ({ pick: stored.custom?.feats }),
}, storage, workers);

export const endless = createEndless();
