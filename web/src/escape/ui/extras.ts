// The extras as the Options, the editor's Generate and the week's theme show them: name and picture (its scene in the help).
import { FEATURES } from '../core/features.js';
import { levelPicture } from '../game/level-picture';
import { SCENES } from '../game/scenes';
import { t } from '../i18n';

export const extras = { title: t('setExtras'), items: FEATURES.map((id: string) => ({ id, name: t(`feat.${id}.title`) })) };
export const extraPicture = (id: string) => levelPicture(SCENES[id === 'plain' ? 'color' : id]!, 120);
export const extraPictures = (): Record<string, string> => Object.fromEntries(FEATURES.map((id: string) => [id, extraPicture(id)]));
/** An extra's picture is about two thirds as high as wide. */
export const EXTRA_HEIGHT = 0.7;
