// Jewels' holiday levels (shared/levels/holiday-levels.ts), made by core/server.js and server/internal/daily/jewels.go.
import { createHolidayLevels, type HolidayOf } from '../../shared/levels/holiday-levels';
import type { JewelLevel } from '../levels';
import { isJewelLevel } from './server-level';

export { isOpen } from '../../shared/levels/holiday-levels';
export type JewelHolidayLevel = HolidayOf<JewelLevel>;

export const { state: holidayState, refresh: refreshHolidays, find: findHolidayLevel, sets: holidaySets, next: nextHolidayLevel } = createHolidayLevels('jewels', isJewelLevel);
