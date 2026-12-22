// "Play custom": the difficulty, the clues (counts always come), the cells and the comb's size of one Endless level.
// The editor's Generate uses it too, for the difficulty and the clues only: its comb is drawn already, and Extreme is
// Endless's alone.
import { For, onCleanup, Show } from 'solid-js';
import { createStore } from 'solid-js/store';
import { CUSTOM, DIFFICULTIES, SIZE_CHOICES } from '../core/endless.js';
import { t } from '../i18n';
import type { BoardSize, Custom, Difficulty } from '../state/endless';
import { TilingToggles } from './TilingToggles';

export function CustomDialog(props: { settings: Custom; tilings?: string[]; onCancel: () => void; onGenerate: (s: Custom & { tilings: string[] }) => void }) {
  const endless = () => !!props.tilings;
  const [draft, set] = createStore<Custom & { tilings: string[]; size: BoardSize }>({
    difficulty: props.settings.difficulty === 'extreme' && !props.tilings ? 'master' : props.settings.difficulty,
    feats: [...props.settings.feats], size: props.settings.size ?? 'auto', tilings: [...(props.tilings ?? ['hex'])],
  });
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
            <For each={(DIFFICULTIES as Difficulty[]).filter((d) => d !== 'extreme' || endless())}>
              {(d) => <button type="button" role="radio" aria-checked={draft.difficulty === d ? 'true' : 'false'} onClick={() => set('difficulty', d)}>{t(d === 'mixed' ? 'diffMixed' : 'label.' + d)}</button>}
            </For>
          </div>
          <Show when={draft.difficulty === 'extreme'}><p class="muted small">{t('extremeHint')}</p></Show>
          <h3>{t('setClues')}</h3>
          <div class="seg multi">
            <For each={CUSTOM}>
              {/* (an Extreme has every kind of clue: core/endless.js) */}
              {(f) => <button type="button" role="checkbox" aria-checked={draft.difficulty === 'extreme' || draft.feats.includes(f) ? 'true' : 'false'} disabled={draft.difficulty === 'extreme'} onClick={() => toggle(f)}>{t(`feat.${f}.title`)}</button>}
            </For>
          </div>
          <p class="muted small">{t('cluesHint')}</p>
          {/* (Endless only: the editor's level has its tiling already) */}
          <Show when={props.tilings}>
            <h3>{t('setTilings')}</h3>
            <TilingToggles value={draft.tilings} onChange={(l) => set('tilings', l)} />
            <h3>{t('setSize')}</h3>
            <div class="seg" role="radiogroup" aria-label={t('setSize')}>
              <For each={SIZE_CHOICES as BoardSize[]}>
                {(s) => <button type="button" role="radio" aria-checked={draft.size === s ? 'true' : 'false'} onClick={() => set('size', s)}>{t('size.' + s)}</button>}
              </For>
            </div>
            <p class="muted small">{t(draft.size === 'auto' ? 'sizeAuto' : 'sizeHint')}</p>
          </Show>
        </div>
        <div class="row">
          <button type="button" data-sfx="close" onClick={() => props.onCancel()}>{t('cancel')}</button>
          <button type="button" class="primary" onClick={() => props.onGenerate({ difficulty: draft.difficulty, feats: [...draft.feats], size: draft.size, tilings: [...draft.tilings] })}>{t('generate')}</button>
        </div>
      </div>
    </div>
  );
}
