// Rush, under Challenges (#rush): the longest run, and the leaderboard of them.
import type { HubView } from '../../shared/hub/game';
import { arcade, clock } from '../state/arcade';
import { arcadeView } from './arcade';
import { t } from './arcade-strings';

export const rush: HubView = {
  id: 'rush', name: t('rush'),
  make: () => arcadeView({
    id: 'rush', icon: 'zap', label: t('rushBest'), value: () => (arcade.rushBest() ? clock(arcade.rushBest()) : '–'), line: () => t('rushLine'),
    play: () => t('start'), rules: ['clock', 'alert', 'zap'],
  }),
};
