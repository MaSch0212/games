// Crates' levels in the shared Workshop (shared/hub/Workshop.tsx).
import { ShareOwn } from '../../shared/edit/ShareDialog';
import { workshopViews } from '../../shared/hub/Workshop';
import { levelPicture } from '../editor/pictures';
import { t } from '../i18n';
import { check, stored } from '../state/checker';
import { mine, ownPlay, playable } from '../state/mine';
import { refreshShared, sharedDef, sharedLevels, sharedState } from '../state/shared';
import type { MyLevel, SharedLevel } from '../state/types';

export const workshop = workshopViews<MyLevel, SharedLevel>({
  intro: t('workshopIntro'), first: t('workshopFirst'),
  mine: mine.list, owns: mine.owns, remove: (l) => mine.remove(l.id),
  copy: (l, name) => mine.create(name, l.rows, l.check, l.copied).id,
  check: (l) => void check(l.rows).then((r) => { if (r) mine.setCheck(l.id, l.rows, stored(r)); }),
  problem: (status) => t('st.' + status),
  tryOut: (l) => !!ownPlay(l), // a level without a known solution can be tried out
  share: (l, close) => (
    <ShareOwn game="crates" level={l} picture={() => <img src={levelPicture(l.rows, 306, 176, true)} alt="" />} find={mine.find} rename={(now, name) => mine.update(now.id, name, now.rows)} publish={mine.publish} onClose={close} />
  ),
  shared: sharedLevels, sharedState, refresh: () => void refreshShared(),
  level: (l) => ('par' in l ? sharedDef(l) : playable(l)),
  measure: (l) => (l.par === 1 ? t('moves1') : t('st.okShort', { n: l.par })),
  picture: (l) => levelPicture(l.rows, undefined, undefined, true), // as it was built, at a holiday too
});
