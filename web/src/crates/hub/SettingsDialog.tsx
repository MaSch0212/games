import { For, onCleanup, Show } from 'solid-js';
import { createStore } from 'solid-js/store';
import { DIFFICULTIES, FEATURES, SIZES } from '../core/endless-gen.js';
import { t } from '../i18n';
import type { EndlessSettings } from '../state/types';

/** The generator settings. `room` (the level editor): the size is that of the editor's room, so it is not offered. */
export function SettingsDialog(props: { settings: EndlessSettings; room?: { w: number; h: number }; onCancel: () => void; onGenerate: (s: EndlessSettings) => void }) {
  const [draft, set] = createStore<EndlessSettings>({ ...props.settings, feats: [...props.settings.feats] });
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') props.onCancel(); };
  window.addEventListener('keydown', onKey);
  onCleanup(() => window.removeEventListener('keydown', onKey));

  const Seg = (p: { items: string[]; prefix: string; multi?: boolean; on: (v: string) => boolean; pick: (v: string) => void }) => (
    <div class="seg" classList={{ multi: p.multi }} role={p.multi ? undefined : 'radiogroup'}>
      <For each={p.items}>
        {(v) => (
          <button type="button" role={p.multi ? 'checkbox' : 'radio'} aria-checked={p.on(v) ? 'true' : 'false'} onClick={() => p.pick(v)}>{t(p.prefix + v)}</button>
        )}
      </For>
    </div>
  );
  return (
    <div class="overlay">
      <div class="dialog wide">
        <h2>{props.room ? t('genTitle') : t('customize')}</h2>
        <div class="settings-body">
          <h3>{t('setSize')}</h3>
          <Show when={props.room} fallback={<Seg items={SIZES} prefix="size." on={(v) => draft.size === v} pick={(v) => set('size', v)} />}>
            {(r) => <p class="muted small">{t('genRoom', { w: r().w, h: r().h })}</p>}
          </Show>
          <h3>{t('setDifficulty')}</h3>
          <Seg items={DIFFICULTIES} prefix="diff." on={(v) => draft.difficulty === v} pick={(v) => set('difficulty', v)} />
          <h3>{t('setFeatures')}</h3>
          <Seg items={FEATURES} prefix="feat." multi on={(v) => draft.feats.includes(v)}
            pick={(v) => set('feats', draft.feats.includes(v) ? draft.feats.filter((f) => f !== v) : [...draft.feats, v])} />
          <p class="muted small">{t('featuresHint')}</p>
        </div>
        <div class="row">
          <button type="button" onClick={() => props.onCancel()}>{t('cancel')}</button>
          <button type="button" class="primary" onClick={() => props.onGenerate({ size: draft.size, difficulty: draft.difficulty, feats: [...draft.feats], mix: false })}>{t('generate')}</button>
        </div>
      </div>
    </div>
  );
}
