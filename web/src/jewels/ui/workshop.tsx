// Jewels' levels in the shared Workshop (shared/hub/Workshop.tsx).
import { ShareOwn } from '../../shared/edit/ShareDialog';
import { workshopViews } from '../../shared/hub/Workshop';
import { layoutPicture, SharePicture } from '../editor/SharePicture';
import { t } from '../i18n';
import { check, stored } from '../state/checker';
import { mine, playable, type MyJewelLevel } from '../state/mine';
import { refreshShared, sharedLevels, sharedState, type SharedJewelLevel } from '../state/shared';

export const workshop = workshopViews<MyJewelLevel, SharedJewelLevel>({
  intro: t('workshopIntro'), first: t('workshopFirst'),
  mine: mine.list, owns: mine.owns, remove: (l) => mine.remove(l.id),
  copy: (l, name) => mine.create(name, l, l.check, true).id,
  check: (l) => { void check(l).then((r) => { if (r) mine.setCheck(l.id, l, stored(r)); }); },
  problem: (status) => t('st.' + status),
  share: (l, close) => (
    <ShareOwn game="jewels" level={l} picture={() => <SharePicture level={l} />} find={mine.find} rename={(now, name) => mine.update(now.id, name, now)} publish={mine.publish} onClose={close} />
  ),
  shared: sharedLevels, sharedState, refresh: () => void refreshShared(),
  level: (l) => ('moves' in l ? l : playable(l)),
  measure: (l) => t(l.moves === 1 ? 'movesN1' : 'movesN', { n: l.moves }),
  picture: (l) => layoutPicture(l, 160),
});
