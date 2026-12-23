// An Endless level by id. "New level" makes the next one as the range and the Options of Endless say.
import { useNavigate, useParams } from '@solidjs/router';
import { createMemo, createSignal, Show } from 'solid-js';
import { usePageClass } from '../../shared/page';
import { filterQuery } from '../../shared/LevelFilters';
import { MakeLevel } from '../../shared/hub/MakeLevel';
import { askForOptions } from '../../shared/hub/options';
import { t } from '../i18n';
import { endless } from '../state/endless';
import { Game } from './Game';

export function EndlessGamePage() {
  usePageClass('game', t('title'));
  const params = useParams();
  const navigate = useNavigate();
  const level = createMemo(() => endless.find(params.id ?? ''));
  const [generating, setGenerating] = createSignal(false);
  const back = () => ({ href: `/bubbles${filterQuery()}#endless`, label: t('tabEndless') });
  return (
    <>
      <Show when={level()} keyed fallback={<>{queueMicrotask(() => navigate(`/bubbles${filterQuery()}#endless`, { replace: true }))}</>}>
        {(def) => (
          <Game def={def} kind={t('endless')} num={t('endlessNo', { n: def.n ?? 0 })} back={back()}
            onNext={() => setGenerating(true)} nextLabel={t('newLevel')} onDevice />
        )}
      </Show>
      <Show when={generating()}>
        <MakeLevel make={() => endless.generate(endless.nextFor())} onClose={() => setGenerating(false)}
          onOptions={() => { askForOptions(); navigate(`/bubbles${filterQuery()}#endless`); }}
          onDone={(l) => { setGenerating(false); navigate(`/bubbles/endless/${l.id}${filterQuery()}`); }} />
      </Show>
    </>
  );
}
