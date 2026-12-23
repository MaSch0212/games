// Endless, as in Crates: "New level" (a tier from the range, special bubbles by chance), "Play custom" (the player's
// own difficulty and special bubbles) and the levels made before, newest first, with the overview's filter.
import { A, useNavigate } from '@solidjs/router';
import { createMemo, createSignal, Show } from 'solid-js';
import { DifficultyRange } from '../../shared/DifficultyRange';
import { Icon } from '../../shared/Icon';
import { filterText, type createLevelFilters } from '../../shared/LevelFilters';
import { VirtualGrid } from '../../shared/VirtualGrid';
import { DIFFICULTIES } from '../core/endless-gen.js';
import { GeneratingDialog } from '../GeneratingDialog';
import { t, tr } from '../i18n';
import type { BubbleLevel } from '../levels';
import { Badges, Pips, Stars } from '../Stars';
import { endless, type EndlessSettings } from '../state/endless';
import { save } from '../state/save';
import { CustomDialog } from './CustomDialog';

const TIERS = DIFFICULTIES.slice(1); // easy ... master

export function EndlessTab(props: { filters: ReturnType<typeof createLevelFilters<BubbleLevel>> }) {
  const navigate = useNavigate();
  const [customizing, setCustomizing] = createSignal(false);
  const [generating, setGenerating] = createSignal<EndlessSettings | null>(null);
  const shown = createMemo(() => endless.list().filter((l) => props.filters.passes(l)));
  return (
    <>
      <p class="muted center">{t('endlessIntro')}</p>
      <DifficultyRange labels={TIERS.map((d) => t('diff.' + d))} value={endless.range()} onChange={(r) => endless.setRange(r)} />
      <div class="endless-bar">
        <button type="button" class="primary" onClick={() => setGenerating(endless.random())}><Icon name="play" /> {t('newLevel')}</button>
        <button type="button" onClick={() => setCustomizing(true)}><Icon name="sliders-horizontal" /> {t('customize')}</button>
      </div>
      <Show when={!endless.count()}><p class="muted center">{t('endlessEmpty')}</p></Show>
      <VirtualGrid id="endless-list" class="level-grid" items={shown()}>
        {(level) => (
          <A class="lvl" classList={{ done: save.isDone(level) }} data-tier={level.tier} href={`/bubbles/endless/${level.id}`}>
            <span>{level.n}</span>
            <span class="stars"><Stars n={save.starsOf(level)} /></span>
            <span class="pips" title={tr('label.', level.label)}><Pips tier={level.tier} /></span>
            <Badges flawless={save.flawless(level.id)} optimal={save.optimal(level.id)} />
          </A>
        )}
      </VirtualGrid>
      <Show when={endless.count() && !shown().length}><p class="muted center">{filterText('noMatch')}</p></Show>
      <Show when={customizing()}>
        <CustomDialog settings={{ difficulty: 'mixed', feats: endless.options().pick }} onCancel={() => setCustomizing(false)}
          onGenerate={(s) => { endless.setOptions({ ...endless.options(), pick: s.feats }); setCustomizing(false); setGenerating(s); }} />
      </Show>
      <Show when={generating()}>
        {(s) => <GeneratingDialog settings={s()} onDone={(l) => { setGenerating(null); navigate(`/bubbles/endless/${l.id}`); }} onClose={() => setGenerating(null)} />}
      </Show>
    </>
  );
}
