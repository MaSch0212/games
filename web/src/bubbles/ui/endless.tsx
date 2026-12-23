// Bubbles' views under Endless: levels made anew, and Zen, a board without end.
import type { HubView } from '../../shared/hub/game';
import { EndlessTab } from '../hub/EndlessTab';
import { t } from '../i18n';
import { zen } from './Zen';

export const endless: HubView[] = [
  { id: 'endless', name: t('hubNewLevels'), make: (hub) => ({ main: () => <EndlessTab filters={hub.filters} /> }) },
  zen,
];
