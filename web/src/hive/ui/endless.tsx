// Hive's view under Endless.
import { endlessView } from '../../shared/hub/Endless';
import type { HubView } from '../../shared/hub/game';
import { EXTREME, TIERS } from '../core/classify.js';
import { TILINGS } from '../core/endless.js';
import { scenePicture } from '../game/scene-pictures';
import { t } from '../i18n';
import { endless as store, SIZES } from '../state/endless';
import { CLUE_HEIGHT, cluePictures, clues } from './clues';

/** The help's scene that shows each comb. */
const SCENE_OF: Record<string, string> = { hex: 'count', oct: 'oct', blocks: 'blocks' };

export const endless: HubView[] = [endlessView(t('tabEndless'), {
  store,
  tiers: [...TIERS, 'extreme'].map((d: string) => t('label.' + d)),
  hint: ([, to]) => (to >= EXTREME ? t('extremeHint') : undefined),
  options: {
    features: clues,
    sizes: SIZES.map((s) => t('size.' + s)),
    cells: TILINGS.map((id) => ({ id, name: t(`tiling.${id}`) })),
    pictures: () => ({ ...cluePictures(), ...Object.fromEntries(TILINGS.map((id) => [id, scenePicture(SCENE_OF[id])])) }),
    height: CLUE_HEIGHT,
  },
})];
