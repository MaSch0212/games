// Marbles on the home page (home/game.ts).
import { gameHome } from '../home/game';
import { t } from './i18n';
import { LEVELS } from './levels';
import { refreshDaily, streak, todaysDaily } from './state/daily';
import { missing } from './state/filters';
import { save } from './state/save';

export default gameHome({
  path: '/marbles', levels: () => LEVELS, save, missing,
  daily: { refresh: refreshDaily, of: todaysDaily, streak, tier: (l) => t('label.' + l.label) },
});
