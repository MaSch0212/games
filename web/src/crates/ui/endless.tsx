// Crates' view under Endless.
import { endlessView } from '../../shared/hub/Endless';
import type { HubView } from '../../shared/hub/game';
import { DIFFICULTIES, FEATURES, SIZES } from '../core/endless-gen.js';
import { tileSwatches } from '../editor/pictures';
import { TILES } from '../editor/tiles';
import { t } from '../i18n';
import { endless as store } from '../state/endless';

/** The tile that stands for each feature. */
export const TILE_OF: Record<string, string> = {
  color: 'A', ice: '~', arrow: '>', fence: '=', sticky: '_', tele: '1', hole: 'O', door: 'X', invdoor: 'I', alldoor: 'E', laser: 'R', paint: 'p', key: 'k', exit: '%',
  belt: 'e', deflect: '/', btele: '4', crumble: ':', latch: 'f', pull: 'm',
};

export const endless: HubView[] = [endlessView(t('tabEndless'), {
  store,
  tiers: DIFFICULTIES.slice(1).map((d) => t('diff.' + d)),
  options: {
    features: { title: t('setFeatures'), items: FEATURES.map((id) => ({ id, name: t('feat.' + id) })) },
    sizes: SIZES.map((s) => t('size.' + s)),
    pictures: () => { const tiles = tileSwatches(TILES); return Object.fromEntries(FEATURES.map((f) => [f, tiles.get(TILE_OF[f]) ?? ''])); },
  },
})];
