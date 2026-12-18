// Sokoban's progress synced with the account (shared/sync.ts).
import { createSync, watchSync as watch } from '../../shared/sync';
import { save, type Save } from './save';

export const createSokobanSync = (s: Save = save) => createSync(s, '/api/progress');
export const sync = createSokobanSync();
export const watchSync = () => watch(save, sync);
