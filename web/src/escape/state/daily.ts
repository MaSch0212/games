// Escape's daily challenges (shared/levels/daily-levels.ts), made by core/server.js and server/internal/daily/escape.go. A
// week's theme is one extra, or plain blocks; its levels get harder from Monday (Hard) to Sunday (Expert).
import { createDailyLevels, type DailyOf } from '../../shared/levels/daily-levels';
import type { EscapeLevel } from '../levels';
import { isEscapeLevel, labelled } from './server-level';

export { localToday } from '../../crates/state/daily';
export type EscapeDaily = DailyOf<EscapeLevel>;

export const { state: dailyState, refresh: refreshDaily, find: findDaily, of: todaysDaily, streak, weeks } = createDailyLevels('escape', isEscapeLevel, labelled);
