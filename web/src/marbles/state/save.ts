// Marbles' saved progress, keyed by level id: the same as Crates' (fewest marbles on the belt with and without a tip, Flawless, Optimal,
// daily challenges won on their day, help cards seen), under a key of its own.
import { createSave } from '../../crates/state/save';
import { starsFor } from '../core/stars.js';

export const KEY = 'games.marbles.v1';
export const save = createSave<{ id: string; par: number; room: number }>(undefined, KEY, (made, l) => starsFor(made, l.par, l.room));
