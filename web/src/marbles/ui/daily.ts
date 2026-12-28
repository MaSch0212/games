// Marbles' daily challenges in the shared overview: an extra for each week, seven marbles that roll off, the most on the belt as the result.
import { sfx } from '../../shared/audio';
import { now } from '../../shared/holiday';
import type { DailyGame } from '../../shared/hub/Daily';
import { t } from '../i18n';
import { dailyState, localToday, refreshDaily, streak, weeks } from '../state/daily';
import { save } from '../state/save';
import { MarblesWeek } from './MarblesWeek';
import { extraPicture } from './extras';

export const daily = (): DailyGame => ({
  today: () => localToday(now()), weeks, state: dailyState, refresh: refreshDaily,
  streak: (date) => streak(save.onTime, date),
  onTime: (l) => save.onTime(l.id),
  theme: (theme) => ({ text: t('weekTheme', { theme: theme === 'plain' ? t('theme.plain') : t(`feat.${theme}.title`) }), pictures: [extraPicture(theme)] }),
  intro: t('dailyIntro'),
  week: MarblesWeek,
  players: (date) => `/api/marbles/daily/${date}/players`,
  result: (r, long) => (long ? (r.moves === 1 ? t('marbles1') : t('marblesN', { n: r.moves ?? 0 })) : String(r.moves ?? 0)),
  solved: () => sfx('tray-full', { delay: 0.72 }),
});
