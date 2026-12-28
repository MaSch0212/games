// The extras as the Options, the editor's Generate and the week's theme show them: name and picture (its tool's in the editor).
import { FEATURES } from '../core/features.js';
import { toolPicture, trayPicture } from '../editor/pictures';
import type { DrawnTool } from '../editor/tools';
import { t } from '../i18n';

const RED = 1;
export const extras = { title: t('setExtras'), items: FEATURES.map((id: string) => ({ id, name: t(`feat.${id}.title`) })) };
const TRAYS: Record<string, 'veiled' | 'coupled' | 'lock'> = { veiled: 'veiled', coupled: 'coupled', lock: 'lock' };
export const extraPicture = (id: string) => (TRAYS[id] ? trayPicture(TRAYS[id]) : toolPicture(id === 'plain' ? 'box' : (id as DrawnTool), RED));
export const extraPictures = (): Record<string, string> => Object.fromEntries(FEATURES.map((id: string) => [id, extraPicture(id)]));
