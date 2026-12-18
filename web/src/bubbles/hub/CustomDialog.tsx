// "Play custom": the difficulty and the special bubbles of one Endless level, as Sokoban's generator settings.
import { For, onCleanup } from 'solid-js';
import { createStore } from 'solid-js/store';
import { CUSTOM, DIFFICULTIES } from '../core/endless-gen.js';
import { t } from '../i18n';
import type { Custom, Difficulty } from '../state/endless';

export function CustomDialog(props: { settings: Custom; onCancel: () => void; onGenerate: (s: Custom) => void }) {
  const [draft, set] = createStore<Custom>({ difficulty: props.settings.difficulty, feats: [...props.settings.feats] });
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
              {(d) => <button type="button" role="radio" aria-checked={draft.difficulty === d ? 'true' : 'false'} onClick={() => set('difficulty', d)}>{t('diff.' + d)}</button>}
            </For>
          </div>
          <h3>{t('setSpecials')}</h3>
          <div class="seg multi">
            <For each={CUSTOM}>
              {(f) => <button type="button" role="checkbox" aria-checked={draft.feats.includes(f) ? 'true' : 'false'} onClick={() => toggle(f)}>{t(`feat.${f}.title`)}</button>}
            </For>
          </div>
          <p class="muted small">{t('specialsHint')}</p>
        </div>
        <div class="row">
          <button type="button" onClick={() => props.onCancel()}>{t('cancel')}</button>
          <button type="button" class="primary" onClick={() => props.onGenerate({ difficulty: draft.difficulty, feats: [...draft.feats] })}>{t('generate')}</button>
        </div>
      </div>
    </div>
  );
}
