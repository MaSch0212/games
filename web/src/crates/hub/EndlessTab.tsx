import { useNavigate } from '@solidjs/router';
import { createEffect, createMemo, createSignal, For, on, onCleanup, Show } from 'solid-js';
import { DifficultyRange } from '../../shared/DifficultyRange';
import { Icon } from '../../shared/Icon';
import { DIFFICULTIES } from '../core/endless-gen.js';
import { GeneratingDialog } from '../GeneratingDialog';
import { t } from '../i18n';
import { endless } from '../state/endless';
import type { EndlessSettings } from '../state/types';
import type { LevelFilters } from './filters';
import { LevelTile } from './LevelTile';
import { SettingsDialog } from './SettingsDialog';

const PAGE = 48;
const TIERS = DIFFICULTIES.slice(1); // easy ... master

export function EndlessTab(props: { filters: LevelFilters }) {
  const navigate = useNavigate();
  const [limit, setLimit] = createSignal(PAGE);
  const [customizing, setCustomizing] = createSignal(false);
  const [generating, setGenerating] = createSignal<EndlessSettings | null>(null);
  const loaded = createMemo(() => (endless.count(), endless.page(0, limit())));
  const shown = createMemo(() => loaded().filter((l) => props.filters.passes(l)));

  // lazy list: load the next page while the sentinel is near the screen
  let sentinel!: HTMLDivElement;
  const more = () => { if (limit() < endless.count()) setLimit(limit() + PAGE); };
  if (typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) more(); }, { rootMargin: '300px' });
    queueMicrotask(() => observer.observe(sentinel));
    onCleanup(() => observer.disconnect());
  }
  createEffect(on(loaded, () => {
    const frame = requestAnimationFrame(() => { if (sentinel.isConnected && sentinel.getBoundingClientRect().top < innerHeight + 300) more(); });
    onCleanup(() => cancelAnimationFrame(frame));
  }, { defer: true }));

  return (
    <>
      <p class="muted center">{t('endlessIntro')}</p>
      {/* "New level": a random tier from this range, a random mix of features; "Play custom": the player's own choice */}
      <DifficultyRange labels={TIERS.map((d) => t('diff.' + d))} value={endless.range()} onChange={(r) => endless.setRange(r)} />
      <div class="endless-bar">
        <button type="button" class="primary" onClick={() => setGenerating(endless.random())}><Icon name="play" /> {t('newLevel')}</button>
        <button type="button" onClick={() => setCustomizing(true)}><Icon name="sliders-horizontal" /> {t('customize')}</button>
      </div>
      <Show when={!endless.count()}><p class="muted center">{t('endlessEmpty')}</p></Show>
      <div id="endless-list" class="level-grid">
        <For each={shown()}>{(lv) => <LevelTile level={lv} number={lv.n!} href={`/crates/endless/${lv.id}`} />}</For>
      </div>
      <Show when={endless.count() && !shown().length && props.filters.active() && limit() >= endless.count()}>
        <p class="muted center">{t('noMatch')}</p>
      </Show>
      <div id="sentinel" ref={sentinel} aria-hidden="true" />
      <Show when={customizing()}>
        <SettingsDialog settings={{ size: 'medium', difficulty: 'mixed', feats: endless.options().pick }} onCancel={() => setCustomizing(false)}
          onGenerate={(s) => { endless.setOptions({ ...endless.options(), pick: s.feats }); setCustomizing(false); setGenerating(s); }} />
      </Show>
      <Show when={generating()}>
        {(s) => <GeneratingDialog settings={s()} onDone={(d) => navigate(`/crates/endless/${d.id}`)} onClose={() => setGenerating(null)} />}
      </Show>
    </>
  );
}
