// Hive's daily challenges in the shared overview: cells of their own for each week, a comb that fills with honey, mistakes and time as
// the result.
import { now } from '../../shared/holiday';
import { sfx } from '../../shared/audio';
import type { DailyGame } from '../../shared/hub/Daily';
import { combPicture, type PictureLevel } from '../editor/picture';
import { t } from '../i18n';
import { clock } from '../clock';
import { dailyState, localToday, refreshDaily, streak, weeks } from '../state/daily';
import { save } from '../state/save';
import { CombWeek } from './CombWeek';

/** A week's cells: their name's key and a small comb of them. */
const CELLS: Record<string, { tiling: string; comb: PictureLevel }> = {
  hexagons: { tiling: 'hex', comb: { w: 2, h: 1, rows: ['eH'], marks: ['..'], lines: [] } },
  octagons: { tiling: 'oct', comb: { w: 3, h: 3, tiling: 'oct', rows: ['e.e', '.H.', 'e.e'], marks: ['...', '...', '...'], lines: [] } },
  blocks: { tiling: 'blocks', comb: { w: 3, h: 2, tiling: 'blocks', rows: ['eeH', 'eee'], marks: ['...', '...'], lines: [], blocks: ['aa.', 'aa.'] } },
};
/** A week's theme in words ("Cells of the week: Octagons"); nothing for a theme this app does not know. */
export const themeLine = (theme: string) => (CELLS[theme] ? t('weekTiling', { theme: t(`tiling.${CELLS[theme].tiling}`) }) : '');

const time = (s: number | undefined) => (s === undefined ? '' : clock(s));

export const daily = (): DailyGame => ({
  today: () => localToday(now()), weeks, state: dailyState, refresh: refreshDaily,
  streak: (date) => streak(save.onTime, date),
  onTime: (l) => save.onTime(l.id),
  theme: (theme) => ({ text: themeLine(theme), pictures: CELLS[theme] ? [combPicture(CELLS[theme].comb, 42)] : [] }),
  intro: t('dailyIntro'),
  week: CombWeek,
  players: (date) => `/api/hive/daily/${date}/players`,
  // the card has room for the time only; what comes before it, the mistakes, is in the list of all
  result: (r, long) => (long ? [r.mistakes === 1 ? t('mistakes1') : t('mistakesN', { n: r.mistakes ?? 0 }), time(r.seconds)].filter(Boolean).join(' · ') : time(r.seconds)),
  solved: () => sfx('pickup', { rate: 1.122, delay: 0.6 }),
});
