// Bubbles' holiday levels (shared/levels/holiday-levels.ts), made by core/server.js and server/internal/daily/bubbles.go.
import { createHolidayLevels, type HolidayOf } from '../../shared/levels/holiday-levels';
import type { BubbleLevel } from '../levels';
import { isBubbleLevel, labelled } from './server-level';

export { isOpen } from '../../shared/levels/holiday-levels';
export type BubbleHolidayLevel = HolidayOf<BubbleLevel>;

export const { list: holidayLevels, state: holidayState, refresh: refreshHolidays, find: findHolidayLevel, sets: holidaySets, next: nextHolidayLevel } = createHolidayLevels('bubbles', isBubbleLevel, labelled);
