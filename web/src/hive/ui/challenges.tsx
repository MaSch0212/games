// Hive's views under Challenges.
import type { HubView } from '../../shared/hub/game';
import { DailyTab, HolidaysTab } from '../hub/ChallengesTab';
import { t } from '../i18n';
import { legacy } from './Legacy';

export const challenges: HubView[] = [
  { id: 'daily', name: t('tabDaily'), make: () => ({ main: () => <DailyTab /> }) },
  { id: 'holidays', name: t('viewHolidays'), make: () => ({ main: () => <HolidaysTab /> }) },
  legacy,
];
