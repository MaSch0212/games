// Bubbles' views under Workshop.
import type { HubView } from '../../shared/hub/game';
import { WorkshopTab } from '../hub/WorkshopTab';
import { t } from '../i18n';

export const workshop: HubView[] = [{ id: 'workshop', name: t('tabWorkshop'), make: (hub) => ({ main: () => <WorkshopTab filters={hub.filters} /> }) }];
