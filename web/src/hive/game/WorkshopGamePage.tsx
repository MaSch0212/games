// Workshop levels: the player's own (from the editor, /hive/mine/:id) and those other players shared
// (/hive/shared/:id). An own level goes back to its editor (as Crates'), a shared one to the others' in the Workshop. As Bubbles'.
import { useNavigate, useParams } from '@solidjs/router';
import { createMemo, Show } from 'solid-js';
import { asked, Gone, PlayLoad } from '../../shared/play/PlayLoad';
import { usePageClass } from '../../shared/page';
import { t } from '../i18n';
import { mine, playable } from '../state/mine';
import { findShared, sharedDef, sharedState } from '../state/shared';
import { Game } from './Game';

const back = () => ({ href: '/hive#others', label: t('tabWorkshop') });

const keyOf = (l: ReturnType<typeof playable>) => l && JSON.stringify([l.id, l.w, l.h, l.rows, l.marks, l.lines, l.patches, l.tiling, l.blocks]);

export function OwnGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  // the same level while its comb stays as it is: a sync that brings other changes leaves the running game alone
  const level = createMemo(() => { const l = mine.find(params.id ?? ''); return l ? playable(l) : null; }, null, { equals: (a, b) => keyOf(a) === keyOf(b) });
  return (
    <Show when={level()} keyed fallback={<>{queueMicrotask(() => navigate('/hive#workshop', { replace: true }))}</>}>
      {(def) => (
        <Game def={def} num={def.name} back={{ href: `/hive/editor/${def.id}`, label: t('editorTitle') }} builtBy="me"
          onNext={() => navigate(`/hive/editor/${def.id}`)} nextLabel={t('edit')} />
      )}
    </Show>
  );
}

export function SharedGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  const load = async (id: string) => {
    const l = await asked(findShared(id), sharedState);
    if (!l) throw new Gone(); // its player took it back
    return l;
  };
  return (
    <PlayLoad of={params.id!} load={load} back={back()} others={back()} game="hive">
      {(l) => {
        const def = sharedDef(l);
        return <Game def={def} num={def.name || t('untitled')} by={t('byAuthor', { name: l.author || t('anonymous') })} back={back()} builtBy="player"
          onNext={() => navigate('/hive#others')} nextLabel={t('tabWorkshop')} />;
      }}
    </PlayLoad>
  );
}
