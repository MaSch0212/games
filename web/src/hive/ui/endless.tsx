// Hive's view under Endless.
import { endlessView } from '../../shared/hub/Endless';
import type { HubView } from '../../shared/hub/game';
import type { EndlessOptions } from '../../shared/hub/options';
import { EXTREME, TIERS } from '../core/classify.js';
import { CUSTOM, TILINGS } from '../core/endless.js';
import { scenePicture } from '../game/scene-pictures';
import { t } from '../i18n';
import { endless as store, SIZES } from '../state/endless';

/** The help's scene that shows each comb; a clue's has the clue's name. */
const SCENE_OF: Record<string, string> = { hex: 'count', oct: 'oct', blocks: 'blocks' };

/** Line runs and lines in holes need line clues (core/endless.js): a pick of them brings line clues along, a mix without line clues has none. */
function note(o: EndlessOptions): string | undefined {
  const needy = ['lineRun', 'hole'];
  if (o.mode === 'pick') return needy.some((f) => o.pick.includes(f)) && !o.pick.includes('line') ? t('linesAlong') : undefined;
  return o.off.includes('line') && !needy.every((f) => o.off.includes(f)) ? t('linesNeeded') : undefined;
}

export const endless: HubView[] = [endlessView(t('tabEndless'), {
  store,
  tiers: [...TIERS, 'extreme'].map((d: string) => t('label.' + d)),
  hint: ([, to]) => (to >= EXTREME ? t('extremeHint') : undefined),
  options: {
    features: { title: t('setClues'), items: CUSTOM.map((id) => ({ id, name: t(`feat.${id}.title`) })), note },
    sizes: SIZES.map((s) => t('size.' + s)),
    cells: TILINGS.map((id) => ({ id, name: t(`tiling.${id}`) })),
    pictures: () => Object.fromEntries([...CUSTOM, ...TILINGS].map((id) => [id, scenePicture(SCENE_OF[id] ?? id)])),
    height: 48,
  },
})];
