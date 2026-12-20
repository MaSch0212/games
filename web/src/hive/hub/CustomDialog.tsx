// "Play custom": the difficulty, the clues (counts always come) and the cells of one Endless level.
import { For, onCleanup, Show } from 'solid-js';
import { createStore } from 'solid-js/store';
import { CUSTOM, DIFFICULTIES } from '../core/endless.js';
import { t } from '../i18n';
import type { Custom, Difficulty } from '../state/endless';
import { TilingToggles } from './TilingToggles';

export function CustomDialog(props: { settings: Custom; tilings?: string[]; onCancel: () => void; onGenerate: (s: Custom & { tilings: string[] }) => void }) {
  const [draft, set] = createStore<Custom & { tilings: string[] }>({ difficulty: props.settings.difficulty, feats: [...props.settings.feats], tilings: [...(props.tilings ?? ['hex'])] });
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') props.onCancel(); };
  window.addEventListener('keydown', onKey);
  onCleanup(() => window.removeEventListener('keydown', onKey));
  const toggle = (f: string) => set('feats', draft.feats.includes(f) ? draft.feats.filter((x) => x !== f) : [...draft.feats, f]);
  return (
    <div class="overlay">
      <div class="dialog wide" role="dialog" aria-label={t('customize')}>
        <h2>{t('customize')}</h2>
        <div class="settings-body">
          <h3>{t('setDifficulty')}</h3>
          <div class="seg" role="radiogroup">
            <For each={DIFFICULTIES as Difficulty[]}>
              {(d) => <button type="button" role="radio" aria-checked={draft.difficulty === d ? 'true' : 'false'} onClick={() => set('difficulty', d)}>{t(d === 'mixed' ? 'diffMixed' : 'label.' + d)}</button>}
            </For>
          </div>
          <h3>{t('setClues')}</h3>
          <div class="seg multi">
            <For each={CUSTOM}>
              {(f) => <button type="button" role="checkbox" aria-checked={draft.feats.includes(f) ? 'true' : 'false'} onClick={() => toggle(f)}>{t(`feat.${f}.title`)}</button>}
            </For>
          </div>
          <p class="muted small">{t('cluesHint')}</p>
          {/* (Endless only: the editor's level has its tiling already) */}
          <Show when={props.tilings}>
            <h3>{t('setTilings')}</h3>
            <TilingToggles value={draft.tilings} onChange={(l) => set('tilings', l)} />
          </Show>
        </div>
        <div class="row">
          <button type="button" data-sfx="close" onClick={() => props.onCancel()}>{t('cancel')}</button>
          <button type="button" class="primary" onClick={() => props.onGenerate({ difficulty: draft.difficulty, feats: [...draft.feats], tilings: [...draft.tilings] })}>{t('generate')}</button>
        </div>
      </div>
    </div>
  );
}
