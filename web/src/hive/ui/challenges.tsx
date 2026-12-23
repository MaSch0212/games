// Hive's views under Challenges.
import type { HubView } from '../../shared/hub/game';
import { holidaysView } from '../../shared/hub/Holidays';
import { DailyTab } from '../hub/ChallengesTab';
import { t } from '../i18n';
import { holidays } from './holidays';
import { legacy } from './Legacy';

export const challenges: HubView[] = [
  { id: 'daily', name: t('tabDaily'), make: () => ({ main: () => <DailyTab /> }) },
  holidaysView(t('viewHolidays'), holidays),
  legacy,
];
