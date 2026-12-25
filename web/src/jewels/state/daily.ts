// Jewels' daily challenges (shared/levels/daily-levels.ts), made by core/server.js and server/internal/daily/jewels.go. A
// week's theme is one feature, or plain levels.
import { createDailyLevels, type DailyOf } from '../../shared/levels/daily-levels';
import type { JewelLevel } from '../levels';
import { isJewelLevel } from './server-level';

export type JewelDaily = DailyOf<JewelLevel>;

export const { state: dailyState, refresh: refreshDaily, find: findDaily, of: todaysDaily, streak, weeks } = createDailyLevels('jewels', isJewelLevel);
