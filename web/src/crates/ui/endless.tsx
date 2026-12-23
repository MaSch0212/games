// Crates' view under Endless.
import { endlessView } from '../../shared/hub/Endless';
import type { HubView } from '../../shared/hub/game';
import { t } from '../i18n';
import { endless as store } from '../state/endless';
import { choices, tiers } from './features';

export const endless: HubView[] = [endlessView(t('tabEndless'), { store, tiers, options: choices })];
