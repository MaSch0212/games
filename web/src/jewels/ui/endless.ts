// Jewels' views under Endless.
import { endlessView } from '../../shared/hub/Endless';
import type { HubView } from '../../shared/hub/game';
import { CUSTOM } from '../core/endless.js';
import { TIERS } from '../core/generator.js';
import { featurePicture } from '../game/pictures';
import { t, tr } from '../i18n';
import { endless as store } from '../state/endless';
import { classic, dig, zen } from './modes';

export const endless: HubView[] = [
  endlessView(t('hubNewLevels'), {
    store,
    tiers: TIERS.map((x) => tr('label.', x.label)),
    options: {
      features: { title: t('setFeatures'), items: CUSTOM.map((id) => ({ id, name: t(`feat.${id}.title`) })) },
      pictures: () => Object.fromEntries(CUSTOM.map((id) => [id, featurePicture(id)])),
    },
  }),
  classic, zen, dig,
];
