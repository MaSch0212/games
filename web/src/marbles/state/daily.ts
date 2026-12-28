// Marbles's daily challenges (shared/levels/daily-levels.ts), made by core/server.js and server/internal/daily/marbles.go. A
// week's theme is one extra, or plain boxes; its levels get harder from Monday (Hard) to Sunday (Expert).
import { createDailyLevels, type DailyOf } from '../../shared/levels/daily-levels';
import type { MarblesLevel } from '../levels';
import { isMarblesLevel, labelled } from './server-level';

export { localToday } from '../../crates/state/daily';
export type MarblesDaily = DailyOf<MarblesLevel>;

export const { state: dailyState, refresh: refreshDaily, find: findDaily, of: todaysDaily, streak, weeks } = createDailyLevels('marbles', isMarblesLevel, labelled);
