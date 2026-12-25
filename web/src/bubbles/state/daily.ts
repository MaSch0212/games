// Bubbles' daily challenges (shared/levels/daily-levels.ts), made by core/server.js and server/internal/daily/bubbles.go.
// A week's theme is one special bubble, or plain bubbles.
import { createDailyLevels, type DailyOf } from '../../shared/levels/daily-levels';
import type { BubbleLevel } from '../levels';
import { isBubbleLevel, labelled } from './server-level';

export { localToday } from '../../crates/state/daily';
export type BubbleDaily = DailyOf<BubbleLevel>;

export const { state: dailyState, refresh: refreshDaily, find: findDaily, of: todaysDaily, streak, weeks } = createDailyLevels('bubbles', isBubbleLevel, labelled);
