// Jewels' views under Challenges.
import { dailyView } from '../../shared/hub/Daily';
import type { HubView } from '../../shared/hub/game';
import { holidaysView } from '../../shared/hub/Holidays';
import { t } from '../i18n';
import { daily } from './daily';
import { holidays } from './holidays';
import { lanterns, rush, whirl } from './modes';

export const challenges: HubView[] = [dailyView(t('tabDaily'), daily), holidaysView(t('viewHolidays'), holidays), rush, whirl, lanterns];
