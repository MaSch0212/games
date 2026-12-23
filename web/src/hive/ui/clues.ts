// The clues a new level may have, as the Options of Endless and the editor's Generate offer them.
import type { EndlessOptions } from '../../shared/hub/options';
import { CUSTOM } from '../core/endless.js';
import { scenePicture } from '../game/scene-pictures';
import { t } from '../i18n';

/** Line runs and lines in holes need line clues (core/endless.js): a pick of them brings line clues along, a mix without line clues has none. */
function note(o: EndlessOptions): string | undefined {
  const needy = ['lineRun', 'hole'];
  if (o.mode === 'pick') return needy.some((f) => o.pick.includes(f)) && !o.pick.includes('line') ? t('linesAlong') : undefined;
  return o.off.includes('line') && !needy.every((f) => o.off.includes(f)) ? t('linesNeeded') : undefined;
}

export const clues = { title: t('setClues'), items: CUSTOM.map((id: string) => ({ id, name: t(`feat.${id}.title`) })), note };
/** px: how high their pictures are on the tiles. */
export const CLUE_HEIGHT = 48;
/** The help's scene of each clue, by its id. */
export const cluePictures = (): Record<string, string> => Object.fromEntries(CUSTOM.map((id: string) => [id, scenePicture(id)]));
