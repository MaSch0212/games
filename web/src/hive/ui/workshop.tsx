// Hive's levels in the shared Workshop (shared/hub/Workshop.tsx).
import { createSignal } from 'solid-js';
import { username } from '../../shared/account';
import { ShareDialog } from '../../shared/edit/ShareDialog';
import { workshopViews } from '../../shared/hub/Workshop';
import { combPicture } from '../editor/picture';
import { t } from '../i18n';
import { clock } from '../clock';
import { check, stored } from '../state/checker';
import { mine, playable, type Layout, type MyHiveLevel } from '../state/mine';
import { refreshShared, sharedDef, sharedLevels, sharedState, type SharedHiveLevel } from '../state/shared';

/** The whole layout: patches and the tiling change what the level is. */
const layoutOf = (l: MyHiveLevel): Layout =>
  ({ w: l.w, h: l.h, rows: l.rows, marks: l.marks, lines: l.lines, ...(l.patches ? { patches: l.patches } : {}), ...(l.tiling ? { tiling: l.tiling } : {}), ...(l.blocks ? { blocks: l.blocks } : {}) });

/** Sharing from the list: a new name is kept when it is shared, or when signing in leads away. */
function Share(props: { level: MyHiveLevel; onClose: () => void }) {
  const l = props.level, [name, setName] = createSignal(l.name);
  const keep = () => { if (name().trim()) mine.update(l.id, name().trim(), layoutOf(l)); };
  return (
    <ShareDialog name={name()} onName={setName} picture={() => <img src={combPicture(l, 306)} alt="" />} authorKey="games.hive.author" author={username() ?? undefined}
      onShare={(author) => { keep(); return mine.publish(l.id, author); }} address={() => { keep(); return '/hive#workshop'; }} onClose={props.onClose} />
  );
}

export const workshop = workshopViews<MyHiveLevel, SharedHiveLevel>({
  intro: t('workshopIntro'), first: t('workshopFirst'),
  mine: mine.list, owns: mine.owns, remove: (l) => mine.remove(l.id),
  copy: (l, name) => mine.create(name, l, l.check, true).id,
  check: (l) => { const lv = layoutOf(l); void check(lv).then((r) => { if (r) mine.setCheck(l.id, lv, stored(r)); }); },
  problem: (status) => t('st.' + status),
  share: (l, close) => <Share level={l} onClose={close} />,
  shared: sharedLevels, sharedState, refresh: () => void refreshShared(),
  level: (l) => ('par' in l ? sharedDef(l) : playable(l)),
  measure: (l) => t('parTime', { t: clock(l.par) }),
  picture: (l) => combPicture(l, 160),
});
