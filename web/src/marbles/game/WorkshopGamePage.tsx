// Workshop levels: the player's own (from the editor, /marbles/mine/:id) and those other players shared
// (/marbles/shared/:id). An own level goes back to its editor, a shared one to the others' in the Workshop.
import { useNavigate, useParams } from '@solidjs/router';
import { createMemo, Show } from 'solid-js';
import { usePageClass } from '../../shared/page';
import { asked, Gone, PlayLoad } from '../../shared/play/PlayLoad';
import { t } from '../i18n';
import { keyOf } from '../state/checker';
import { mine, playable } from '../state/mine';
import { findShared, sharedDef, sharedState } from '../state/shared';
import { Game } from './Game';

const back = () => ({ href: '/marbles#others', label: t('tabWorkshop') });

const same = (l: ReturnType<typeof playable>) => l && l.id + keyOf(l);

export function OwnGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  // the same level while its field stays as it is: a sync that brings other changes leaves the running game alone
  const level = createMemo(() => { const l = mine.find(params.id ?? ''); return l ? playable(l) : null; }, null, { equals: (a, b) => same(a) === same(b) });
  return (
    <Show when={level()} keyed fallback={<>{queueMicrotask(() => navigate('/marbles#workshop', { replace: true }))}</>}>
      {(def) => (
        <Game def={def} num={def.name || t('untitled')} back={{ href: `/marbles/editor/${def.id}`, label: t('editorTitle') }} builtBy="me"
          onNext={() => navigate(`/marbles/editor/${def.id}`)} nextLabel={t('edit')} />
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
    <PlayLoad of={params.id!} load={load} back={back()} others={back()} game="marbles">
      {(l) => {
        const def = sharedDef(l);
        return <Game def={def} num={def.name || t('untitled')} by={t('byAuthor', { name: l.author || t('anonymous') })} back={back()} builtBy="player"
          onNext={() => navigate('/marbles#others')} nextLabel={t('tabWorkshop')} />;
      }}
    </PlayLoad>
  );
}
