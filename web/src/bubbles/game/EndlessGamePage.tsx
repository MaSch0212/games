// An Endless level by id. "New level" makes another like it if it came from "Play custom", else a random one.
import { useNavigate, useParams } from '@solidjs/router';
import { createMemo, createSignal, Show } from 'solid-js';
import { usePageClass } from '../../shared/page';
import { GeneratingDialog } from '../GeneratingDialog';
import { t } from '../i18n';
import { endless } from '../state/endless';
import { Game } from './Game';

export function EndlessGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  const level = createMemo(() => endless.find(params.id ?? ''));
  const [generating, setGenerating] = createSignal(false);
  const back = () => ({ href: '/bubbles#endless', label: t('tabEndless') });
  return (
    <>
      <Show when={level()} keyed fallback={<>{queueMicrotask(() => navigate('/bubbles#endless', { replace: true }))}</>}>
        {(def) => (
          <Game def={def} kind={t('endless')} num={t('endlessNo', { n: def.n ?? 0 })} back={back()}
            onNext={() => setGenerating(true)} nextLabel={t('newLevel')} />
        )}
      </Show>
      <Show when={generating()}>
        <GeneratingDialog settings={endless.nextFor(level()!)} onClose={() => setGenerating(false)}
          onDone={(l) => { setGenerating(false); navigate(`/bubbles/endless/${l.id}`); }} />
      </Show>
    </>
  );
}
