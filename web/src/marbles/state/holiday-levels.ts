// Marbles' holiday levels (shared/levels/holiday-levels.ts), made by core/server.js and server/internal/daily/marbles.go.
import { createHolidayLevels, type HolidayOf } from '../../shared/levels/holiday-levels';
import type { MarblesLevel } from '../levels';
import { isMarblesLevel, labelled } from './server-level';

export { isOpen } from '../../shared/levels/holiday-levels';
export type MarblesHolidayLevel = HolidayOf<MarblesLevel>;

export const { state: holidayState, refresh: refreshHolidays, find: findHolidayLevel, sets: holidaySets, next: nextHolidayLevel } = createHolidayLevels('marbles', isMarblesLevel, labelled);
