// Workshop levels: the player's own (from the editor, /bubbles/mine/:id) and those other players shared
// (/bubbles/shared/:id). An own level goes back to its editor (as Crates'), a shared one to the Workshop.
import { useNavigate, useParams } from '@solidjs/router';
import { createMemo, createResource, Show } from 'solid-js';
import { usePageClass } from '../../shared/page';
import { t } from '../i18n';
import { mine, playable } from '../state/mine';
import { findShared, sharedDef } from '../state/shared';
import { Game } from './Game';

const back = () => ({ href: '/bubbles#workshop', label: t('tabWorkshop') });

export function OwnGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  const level = createMemo(() => { const l = mine.find(params.id ?? ''); return l ? playable(l) : null; });
  return (
    <Show when={level()} keyed fallback={<>{queueMicrotask(() => navigate('/bubbles#workshop', { replace: true }))}</>}>
      {(def) => (
        <Game def={def} num={def.name} back={{ href: `/bubbles/editor/${def.id}`, label: t('editorTitle') }} builtBy="me"
          onNext={() => navigate(`/bubbles/editor/${def.id}`)} nextLabel={t('edit')} />
      )}
    </Show>
  );
}

export function SharedGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  const [level] = createResource(() => params.id, async (id) => {
    const l = await findShared(id);
    if (!l) queueMicrotask(() => navigate('/bubbles#workshop', { replace: true }));
    return l;
  });
  return (
    <Show when={level()} keyed>
      {(l) => {
        const def = sharedDef(l);
        return <Game def={def} num={def.name || t('untitled')} by={t('byAuthor', { name: l.author || t('anonymous') })} back={back()} builtBy="player"
          onNext={() => navigate('/bubbles#workshop')} nextLabel={t('tabWorkshop')} />;
      }}
    </Show>
  );
}
