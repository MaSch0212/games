// Bubbles' views under Endless: levels made anew, and Zen, a board without end.
import type { HubView } from '../../shared/hub/game';
import { ArcadeTab } from '../hub/ArcadeTab';
import { EndlessTab } from '../hub/EndlessTab';
import { t } from '../i18n';

export const endless: HubView[] = [
  { id: 'endless', name: t('hubNewLevels'), make: (hub) => ({ main: () => <EndlessTab filters={hub.filters} /> }) },
  { id: 'zen', name: t('tabZen'), make: () => ({ main: () => <ArcadeTab mode="zen" /> }) },
];
