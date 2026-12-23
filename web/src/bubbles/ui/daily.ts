// Bubbles' daily challenges in the shared overview: a special bubble for each week, seven bubbles that pop, points as the result.
import { now } from '../../shared/holiday';
import { sfx } from '../../shared/audio';
import type { DailyGame } from '../../shared/hub/Daily';
import { theme as look } from '../../shared/theme';
import { toolPictures, type ToolId } from '../editor/tools';
import { t } from '../i18n';
import { dailyState, localToday, refreshDaily, streak, weeks } from '../state/daily';
import { save } from '../state/save';
import { BubbleWeek } from './BubbleWeek';

const points = (n: number) => n.toLocaleString(document.documentElement.lang || undefined);

export const daily = (): DailyGame => ({
  today: () => localToday(now()), weeks, state: dailyState, refresh: refreshDaily,
  streak: (date) => streak(save.onTime, date),
  onTime: (l) => save.onTime(l.id),
  theme: (theme) => ({
    text: t('weekTheme', { theme: theme === 'plain' ? t('theme.plain') : t(`feat.${theme}.title`) }),
    pictures: [toolPictures(3, look())[(theme === 'plain' ? 'bubble' : theme) as ToolId] ?? ''],
  }),
  intro: t('dailyIntro'),
  week: BubbleWeek,
  players: (date) => `/api/bubbles/daily/${date}/players`,
  result: (r, long) => (long ? t('pointsN', { n: points(r.points ?? 0) }) : points(r.points ?? 0)),
  solved: () => sfx('pop', { delay: 0.72 }),
});
