// Crates' views under Challenges.
import type { HubView } from '../../shared/hub/game';
import { DailyTab } from '../hub/DailyTab';
import { HolidaysTab } from '../hub/ChallengesTab';
import { t } from '../i18n';

export const challenges: HubView[] = [
  { id: 'daily', name: t('tabDaily'), make: () => ({ main: () => <DailyTab /> }) },
  { id: 'holidays', name: t('viewHolidays'), make: () => ({ main: () => <HolidaysTab /> }) },
];
