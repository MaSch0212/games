// Escape's view under Endless.
import { endlessView } from '../../shared/hub/Endless';
import type { HubView } from '../../shared/hub/game';
import { LABELS } from '../core/classify.js';
import { t } from '../i18n';
import { endless as store, SIZES } from '../state/endless';
import { EXTRA_HEIGHT, extraPictures, extras } from './extras';

export const endless: HubView[] = [endlessView(t('tabEndless'), {
  store,
  tiers: LABELS.map((l: string) => t('label.' + l)),
  options: { features: extras, sizes: SIZES.map((s) => t('size.' + s)), pictures: extraPictures, height: EXTRA_HEIGHT },
})];
