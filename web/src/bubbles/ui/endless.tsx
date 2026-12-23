// Bubbles' views under Endless: levels made anew, and Zen, a board without end.
import { endlessView } from '../../shared/hub/Endless';
import type { HubView } from '../../shared/hub/game';
import { theme } from '../../shared/theme';
import { CUSTOM, DIFFICULTIES } from '../core/endless-gen.js';
import { toolPictures } from '../editor/tools';
import { t } from '../i18n';
import { endless as store } from '../state/endless';
import { zen } from './Zen';

const VIOLET = 5; // the colour of the bubbles that have one

export const endless: HubView[] = [
  endlessView(t('hubNewLevels'), {
    store,
    tiers: DIFFICULTIES.slice(1).map((d) => t('diff.' + d)),
    options: {
      features: { title: t('setSpecials'), items: CUSTOM.map((id) => ({ id, name: t(`feat.${id}.title`) })) },
      pictures: () => toolPictures(VIOLET, theme()),
    },
  }),
  zen,
];
