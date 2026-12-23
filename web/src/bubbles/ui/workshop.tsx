// Bubbles' levels in the shared Workshop (shared/hub/Workshop.tsx).
import { ShareOwn } from '../../shared/edit/ShareDialog';
import { workshopViews } from '../../shared/hub/Workshop';
import { EDITOR_COLS } from '../core/check.js';
import { SharePicture } from '../editor/SharePicture';
import { levelPicture } from '../game/level-picture';
import { lang, t } from '../i18n';
import { check, stored } from '../state/checker';
import { mine, playable, type MyBubbleLevel } from '../state/mine';
import { refreshShared, sharedDef, sharedLevels, sharedState, type SharedBubbleLevel } from '../state/shared';

export const workshop = workshopViews<MyBubbleLevel, SharedBubbleLevel>({
  intro: t('workshopIntro'), first: t('workshopFirst'),
  mine: mine.list, owns: mine.owns, remove: (l) => mine.remove(l.id),
  copy: (l, name) => mine.create(name, l.rows, l.seed, !!l.powers, l.check, true).id,
  check: (l) => { const lv = { rows: l.rows, seed: l.seed, powers: !!l.powers }; void check(lv).then((r) => { if (r) mine.setCheck(l.id, lv, stored(r)); }); },
  problem: (status) => t('st.' + status),
  share: (l, close) => (
    <ShareOwn game="bubbles" level={l} picture={() => <SharePicture rows={l.rows} />} find={mine.find} rename={(now, name) => mine.update(now.id, name, now.rows, now.seed, !!now.powers)} publish={mine.publish} onClose={close} />
  ),
  shared: sharedLevels, sharedState, refresh: () => void refreshShared(),
  level: (l) => ('par' in l ? sharedDef(l) : playable(l)),
  measure: (l) => t('pointsN', { n: l.points.toLocaleString(lang) }),
  picture: (l) => levelPicture({ id: `${l.id}:${l.rows.join('|')}`, rows: l.rows, cols: EDITOR_COLS }, 160),
  pictureFrom: 'top',
});
