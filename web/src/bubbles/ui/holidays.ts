// Bubbles' holiday levels in the shared overview (shared/hub/Holidays.tsx).
import { testing } from '../../crates/state/testing';
import type { HubHolidays } from '../../shared/hub/HolidayBoard';
import { t } from '../i18n';
import { holidaySets, holidayState, isOpen, refreshHolidays } from '../state/holiday-levels';

export const holidays: HubHolidays = {
  sets: () => holidaySets(),
  state: holidayState,
  refresh: () => void refreshHolidays(),
  open: (l, today) => isOpen(l, today) || testing(),
  href: (l) => `/bubbles/holiday/${l.id}`,
  text: (h) => t(`holidayText.${h}`),
};
