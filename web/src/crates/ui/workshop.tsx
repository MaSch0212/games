// Crates' levels in the shared Workshop (shared/hub/Workshop.tsx).
import { createSignal } from 'solid-js';
import { username } from '../../shared/account';
import { ShareDialog } from '../../shared/edit/ShareDialog';
import { workshopViews } from '../../shared/hub/Workshop';
import { levelPicture } from '../editor/pictures';
import { t } from '../i18n';
import { check, stored } from '../state/checker';
import { mine, ownPlay, playable } from '../state/mine';
import { refreshShared, sharedDef, sharedLevels, sharedState } from '../state/shared';
import type { MyLevel, SharedLevel } from '../state/types';

/** Sharing from the list: the same question as in the editor, where the name can be changed for the last time. */
function Share(props: { level: MyLevel; onClose: () => void }) {
  const { id, rows, name: before } = props.level;
  const [name, setName] = createSignal(before);
  /** Signing in leaves the app. */
  const keep = () => { const n = name().trim(); if (n && n !== before) mine.update(id, n, rows); return '/crates#workshop'; };
  return (
    <ShareDialog name={name()} onName={setName} picture={() => <img src={levelPicture(rows, 306, 176)} alt="" />} authorKey="games.crates.author" author={username() ?? undefined}
      onShare={(author) => mine.publish(id, author, name())} address={keep} onClose={props.onClose} />
  );
}

export const workshop = workshopViews<MyLevel, SharedLevel>({
  intro: t('workshopIntro'), first: t('workshopFirst'),
  mine: mine.list, owns: mine.owns, remove: (l) => mine.remove(l.id),
  copy: (l, name) => mine.create(name, l.rows, l.check, l.copied).id,
  check: (l) => void check(l.rows).then((r) => { if (r) mine.setCheck(l.id, l.rows, stored(r)); }),
  problem: (status) => t('st.' + status),
  tryOut: (l) => !!ownPlay(l), // a level without a known solution can be tried out
  share: (l, close) => <Share level={l} onClose={close} />,
  shared: sharedLevels, sharedState, refresh: () => void refreshShared(),
  level: (l) => ('par' in l ? sharedDef(l) : playable(l)),
  measure: (l) => (l.par === 1 ? t('moves1') : t('st.okShort', { n: l.par })),
  picture: (l) => levelPicture(l.rows),
});
