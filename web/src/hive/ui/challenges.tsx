// Hive's views under Challenges.
import type { HubView } from '../../shared/hub/game';
import { DailyTab, HolidaysTab } from '../hub/ChallengesTab';
import { LegacyTab } from '../hub/LegacyTab';
import { t } from '../i18n';

export const challenges: HubView[] = [
  { id: 'daily', name: t('tabDaily'), make: () => ({ main: () => <DailyTab /> }) },
  { id: 'holidays', name: t('viewHolidays'), make: () => ({ main: () => <HolidaysTab /> }) },
  { id: 'legacy', name: t('tabLegacy'), make: () => ({ main: () => <LegacyTab /> }) },
];
