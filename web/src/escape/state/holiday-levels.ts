// Escape's holiday levels (shared/levels/holiday-levels.ts), made by core/server.js and server/internal/daily/escape.go.
import { createHolidayLevels, type HolidayOf } from '../../shared/levels/holiday-levels';
import type { EscapeLevel } from '../levels';
import { isEscapeLevel, labelled } from './server-level';

export { isOpen } from '../../shared/levels/holiday-levels';
export type EscapeHolidayLevel = HolidayOf<EscapeLevel>;

export const { state: holidayState, refresh: refreshHolidays, find: findHolidayLevel, sets: holidaySets, next: nextHolidayLevel } = createHolidayLevels('escape', isEscapeLevel, labelled);
