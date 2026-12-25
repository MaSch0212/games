// The editor's Generate: a level made into the field the player drew (core/check.js fillField), in web workers.
import type { GenerateOptions } from '../../shared/edit/GenerateDialog';
import { featuresFrom } from '../../shared/hub/options';
import { tierIn } from '../../shared/tier-range';
import { fillField } from '../core/check.js';
import { BUDGET, CUSTOM } from '../core/endless.js';
import type { Layout } from '../core/types';
import { race, type Spawn } from './race';

const spawnWorker: Spawn = () => new Worker(new URL('../workers/fill-worker.js', import.meta.url), { type: 'module' });
const WORKERS = typeof navigator === 'undefined' ? 1 : Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));

/** Fills `level`'s field with a level as the dialog's options say: { promise (null: none found), cancel }. */
export function fill(level: Layout, o: GenerateOptions, { spawn = spawnWorker, workers = WORKERS, random = Math.random } = {}) {
  const tier = tierIn([o.range[0] + 1, o.range[1] + 1], random), { pick = null, allow = null } = featuresFrom(o, CUSTOM);
  const how = { level: { ...level }, tier, pick, allow, timeMs: Math.min(20000, BUDGET[tier - 1]) };
  return race(how, tier, { spawn, workers, here: (seed) => fillField({ ...how, seed, timeMs: 4000 }) });
}
