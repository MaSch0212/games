// Bubbles' views under Challenges.
import type { HubView } from '../../shared/hub/game';
import { ArcadeTab } from '../hub/ArcadeTab';
import { DailyTab, HolidaysTab } from '../hub/ChallengesTab';
import { t } from '../i18n';

export const challenges: HubView[] = [
  { id: 'daily', name: t('tabDaily'), make: () => ({ main: () => <DailyTab /> }) },
  { id: 'holidays', name: t('viewHolidays'), make: () => ({ main: () => <HolidaysTab /> }) },
  { id: 'rush', name: t('tabRush'), make: () => ({ main: () => <ArcadeTab mode="rush" /> }) },
];
