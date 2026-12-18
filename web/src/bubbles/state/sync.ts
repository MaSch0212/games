// Bubbles' progress synced with the account (shared/sync.ts), like Sokoban's. Endless levels stay on the device: the
// server keeps only levels it knows (the campaign, the daily challenges and the holiday levels).
import { createSync, watchSync as watch } from '../../shared/sync';
import { save } from './save';

export const sync = createSync(save, '/api/bubbles/progress');
export const watchSync = () => watch(save, sync);
