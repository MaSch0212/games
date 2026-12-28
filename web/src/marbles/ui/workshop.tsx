// Marbles' levels in the shared Workshop (shared/hub/Workshop.tsx).
import { ShareOwn } from '../../shared/edit/ShareDialog';
import { workshopViews } from '../../shared/hub/Workshop';
import { levelPicture } from '../game/level-picture';
import { t } from '../i18n';
import { check, stored } from '../state/checker';
import { mine, playable, type MyMarblesLevel } from '../state/mine';
import { refreshShared, sharedDef, sharedLevels, sharedState, type SharedMarblesLevel } from '../state/shared';

export const workshop = workshopViews<MyMarblesLevel, SharedMarblesLevel>({
  intro: t('workshopIntro'), first: t('workshopFirst'),
  mine: mine.list, owns: mine.owns, remove: (l) => mine.remove(l.id),
  copy: (l, name) => mine.create(name, l, l.check, true).id,
  check: (l) => void check(l).then((r) => { if (r) mine.setCheck(l.id, l, stored(r)); }),
  problem: (status) => t('st.' + status),
  share: (l, close) => (
    <ShareOwn game="marbles" level={l} picture={() => <img src={levelPicture(l, 306, 176)} alt="" />} find={mine.find} rename={(now, name) => mine.update(now.id, name, now)} publish={mine.publish} onClose={close} />
  ),
  shared: sharedLevels, sharedState, refresh: () => void refreshShared(),
  level: (l) => ('par' in l ? sharedDef(l) : playable(l)),
  measure: (l) => (l.par === 1 ? t('marbles1') : t('marblesN', { n: l.par })),
  picture: (l) => levelPicture(l, 200),
});
