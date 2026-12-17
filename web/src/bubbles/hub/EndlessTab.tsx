// Endless: pick a difficulty, make a new level, or play one made before (newest first).
import { A, useNavigate } from '@solidjs/router';
import { createSignal, For, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { DIFFICULTIES } from '../core/endless-gen.js';
import { GeneratingDialog } from '../GeneratingDialog';
import { t, tr } from '../i18n';
import { Badges, Pips, Stars } from '../Stars';
import { endless, type Difficulty } from '../state/endless';
import { save } from '../state/save';

export function EndlessTab() {
  const navigate = useNavigate();
  const [generating, setGenerating] = createSignal<Difficulty | null>(null);
  return (
    <>
      <p class="muted center">{t('endlessIntro')}</p>
      <div class="diff-picker" role="radiogroup" aria-label={t('newLevel')}>
        <For each={DIFFICULTIES as Difficulty[]}>
          {(d, i) => (
            <button type="button" role="radio" aria-checked={endless.difficulty() === d ? 'true' : 'false'} data-tier={i() || undefined}
              onClick={() => endless.setDifficulty(d)}>{t('diff.' + d)}</button>
          )}
        </For>
      </div>
      <div class="endless-bar">
        <button type="button" class="primary" onClick={() => setGenerating(endless.difficulty())}><Icon name="play" /> {t('newLevel')}</button>
      </div>
      <Show when={!endless.count()}><p class="muted center">{t('endlessEmpty')}</p></Show>
      <div id="endless-list" class="level-grid">
        <For each={endless.list()}>
          {(level) => (
            <A class="lvl" classList={{ done: save.isDone(level) }} data-tier={level.tier} href={`/bubbles/endless/${level.id}`}>
              <span>{level.n}</span>
              <span class="stars"><Stars n={save.starsOf(level)} /></span>
              <span class="pips" title={tr('label.', level.label)}><Pips tier={level.tier} /></span>
              <Badges flawless={save.flawless(level.id)} optimal={save.optimal(level.id)} />
            </A>
          )}
        </For>
      </div>
      <Show when={generating()}>
        {(d) => <GeneratingDialog difficulty={d()} onDone={(l) => { setGenerating(null); navigate(`/bubbles/endless/${l.id}`); }} onClose={() => setGenerating(null)} />}
      </Show>
    </>
  );
}
