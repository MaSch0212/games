// Jewels' Endless levels (shared/levels/endless-store.ts), made by core/endless.js.
import { askNew, createEndlessStore, type WorkerLike } from '../../shared/levels/endless-store';
import { CUSTOM, generateLevel } from '../core/endless.js';
import type { JewelLevel } from '../levels';

/** An Endless level has its number. */
export type EndlessLevel = JewelLevel & { n?: number };

const spawnWorker = (): WorkerLike => new Worker(new URL('../workers/endless-worker.js', import.meta.url), { type: 'module' });

export const createEndless = (storage?: Storage, spawn: () => WorkerLike = spawnWorker, workers?: number) =>
  createEndlessStore<EndlessLevel>({ key: 'games.jewels.endless.v1', features: CUSTOM, spawn, generate: generateLevel, ask: askNew }, storage, workers);

export const endless = createEndless();
