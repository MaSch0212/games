// Rush, under Challenges (#rush): the longest run, and the leaderboard of them.
import { modeAsView } from '../../shared/hub/ModeView';
import { arcade, clock } from '../state/arcade';
import { rules, t } from './arcade-strings';

export const rush = modeAsView({
  game: 'bubbles', id: 'rush', name: t('rush'), icon: 'zap', tone: 'rush', empty: t('rushEmpty'), rules: rules('rush', ['clock', 'alert', 'zap']),
  label: t('rushBest'), value: () => (arcade.rushBest() ? clock(arcade.rushBest()) : '–'), line: () => t('rushLine'),
});
