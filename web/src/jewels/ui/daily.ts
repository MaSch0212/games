// Jewels' daily challenges in the shared overview: a theme for each week, seven jewels to set, points as the result.
import { localToday } from '../../crates/state/daily';
import { sfx } from '../../shared/audio';
import { now } from '../../shared/holiday';
import type { DailyGame } from '../../shared/hub/Daily';
import { featurePicture } from '../game/pictures';
import { fmt, t } from '../i18n';
import { dailyState, refreshDaily, streak, weeks } from '../state/daily';
import { save } from '../state/save';
import { JewelWeek } from './JewelWeek';

export const daily = (): DailyGame => ({
  today: () => localToday(now()), weeks, state: dailyState, refresh: refreshDaily,
  streak: (date) => streak(save.onTime, date),
  onTime: (l) => save.onTime(l.id),
  theme: (theme) => ({ text: t('weekTheme', { theme: theme === 'plain' ? t('theme.plain') : t(`feat.${theme}.title`) }), pictures: [featurePicture(theme)] }),
  intro: t('dailyIntro'),
  week: JewelWeek,
  players: (date) => `/api/jewels/daily/${date}/players`,
  result: (r, long) => (long ? t('pointsN', { n: fmt(r.points ?? 0) }) : fmt(r.points ?? 0)),
  solved: () => sfx('match', { delay: 0.72 }),
});
