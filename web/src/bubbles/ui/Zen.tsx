// Zen, under Endless (#zen, its address from when it had a tab of its own): the points of all days, and the board that waits.
import { onMount } from 'solid-js';
import type { HubView } from '../../shared/hub/game';
import { arcade } from '../state/arcade';
import { zenFound } from '../state/zen-moved';
import { arcadeView } from './arcade';
import { lang, t } from './arcade-strings';

const fmt = (n: number) => n.toLocaleString(lang);

export const zen: HubView = {
  id: 'zen', name: t('zen'),
  make: () => {
    onMount(zenFound);
    return arcadeView({
      id: 'zen', icon: 'orbit', label: t('zenTotal'), value: () => fmt(arcade.zenTotal()),
      line: () => { const b = arcade.zenBoard(); return b ? t('zenWaiting', { n: fmt(b.points) }) : t('zenLine'); },
      play: () => t(arcade.zenBoard() ? 'goOn' : 'start'), rules: ['bubbles', 'orbit', 'cloud'],
    });
  },
};
