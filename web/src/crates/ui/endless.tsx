// Crates' views under Endless.
import type { HubView } from '../../shared/hub/game';
import { EndlessTab } from '../hub/EndlessTab';
import { t } from '../i18n';

export const endless: HubView[] = [{ id: 'endless', name: t('tabEndless'), make: (hub) => ({ main: () => <EndlessTab filters={hub.filters} /> }) }];
