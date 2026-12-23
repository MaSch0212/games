// Crates' daily challenges in the shared overview: a theme of special tiles for each week, the storeroom, moves as the result.
import { now } from '../../shared/holiday';
import { sfx } from '../../shared/audio';
import type { DailyGame } from '../../shared/hub/Daily';
import { themeName } from '../dates';
import { tileSwatches } from '../editor/pictures';
import { TILES } from '../editor/tiles';
import { t } from '../i18n';
import { dailyState, localToday, refreshDaily, streak, weeks } from '../state/daily';
import { save } from '../state/save';
import { CrateWeek } from './CrateWeek';

/** The tile that stands for a feature. */
const FEATURE_TILE: Record<string, string> = {
  color: 'A', ice: '~', arrow: '>', fence: '=', sticky: '_', tele: '1', hole: 'O', door: 'X', invdoor: 'I', alldoor: 'E', laser: 'R',
  paint: 'p', key: 'k', exit: '%', belt: 'e', deflect: '/', btele: '4', crumble: ':', latch: 'f', pull: 'm',
};

/** Today's date, followed as the minutes pass. Only the holidays have a clock that can be shifted (testing). */
export const today = () => { now(); return localToday(); };

export const daily = (): DailyGame => ({
  today, weeks, state: dailyState, refresh: refreshDaily,
  streak: (date) => streak(save.onTime, date),
  onTime: (l) => save.onTime(l.id),
  theme: (theme) => ({ text: t('weekTheme', { theme: themeName(theme) }), pictures: theme === 'plain' ? [] : theme.split('+').map((f) => tileSwatches(TILES).get(FEATURE_TILE[f]) ?? '') }),
  intro: t('dailyIntro'),
  week: CrateWeek,
  players: (date) => `/api/daily/${date}/players`,
  result: (r) => t(r.moves === 1 ? 'resultsMoves1' : 'resultsMoves', { n: r.moves ?? 0 }),
  solved: () => { sfx('push', { delay: 0.55 }); sfx('target', { delay: 1.05 }); },
});
