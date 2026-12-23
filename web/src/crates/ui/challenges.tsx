// Crates' views under Challenges.
import type { HubView } from '../../shared/hub/game';
import { holidaysView } from '../../shared/hub/Holidays';
import { DailyTab } from '../hub/DailyTab';
import { t } from '../i18n';
import { holidays } from './holidays';

export const challenges: HubView[] = [
  { id: 'daily', name: t('tabDaily'), make: () => ({ main: () => <DailyTab /> }) },
  holidaysView(t('viewHolidays'), holidays),
];
