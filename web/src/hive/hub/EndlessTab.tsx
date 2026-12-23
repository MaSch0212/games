// Endless, as in the other games: "New level" (a tier from the range, clues by chance), "Play custom" (the player's
// own difficulty and clues) and the levels made before, newest first, with the overview's filter.
import { A, useNavigate } from '@solidjs/router';
import { createMemo, createSignal, Show } from 'solid-js';
import { DifficultyRange } from '../../shared/DifficultyRange';
import { Icon } from '../../shared/Icon';
import { filterText, type createLevelFilters } from '../../shared/LevelFilters';
import { VirtualGrid } from '../../shared/VirtualGrid';
import { TIERS } from '../core/classify.js';
import { GeneratingDialog } from '../GeneratingDialog';
import { t } from '../i18n';
import { markOf, type HiveLevel } from '../levels';
import { Badges, Pips, Stars, TipMark } from '../Stars';
import { endless, type EndlessSettings } from '../state/endless';
import { save } from '../state/save';
import { CustomDialog } from './CustomDialog';
import { TilingToggles } from './TilingToggles';

export function EndlessTab(props: { filters: ReturnType<typeof createLevelFilters<HiveLevel>> }) {
  const navigate = useNavigate();
  const [customizing, setCustomizing] = createSignal(false);
  const [generating, setGenerating] = createSignal<EndlessSettings | null>(null);
  const shown = createMemo(() => endless.list().filter((l) => props.filters.passes(l)));
  return (
    <>
      <p class="muted center">{t('endlessIntro')}</p>
      <DifficultyRange labels={TIERS.map((d: string) => t('label.' + d))} value={endless.range()} onChange={(r) => endless.setRange(r)} />
      <TilingToggles centered value={endless.options().tilings!} onChange={(l) => endless.setOptions({ ...endless.options(), tilings: l })} />
      <div class="endless-bar">
        <button type="button" class="primary" data-sfx="open" onClick={() => setGenerating(endless.random())}><Icon name="play" /> {t('newLevel')}</button>
        <button type="button" data-sfx="open" onClick={() => setCustomizing(true)}><Icon name="sliders-horizontal" /> {t('customize')}</button>
      </div>
      <Show when={!endless.count()}><p class="muted center">{t('endlessEmpty')}</p></Show>
      <VirtualGrid id="endless-list" class="level-grid" items={shown()}>
        {(level) => (
          <A class="lvl" classList={{ done: save.isDone(level) }} data-tier={level.tier} data-mark={markOf(level)} href={`/hive/endless/${level.id}`}>
            <span>{level.n}</span>
            <span class="stars"><Stars n={save.starsOf(level)} assisted={save.assisted(level.id)} /></span>
            <span class="pips" title={t('label.' + level.label)}><Pips tier={level.tier} mark={level.label} /></span>
            <Badges flawless={save.flawless(level.id)} swift={save.swift(level.id)} />
            <Show when={save.assisted(level.id)}><TipMark /></Show>
          </A>
        )}
      </VirtualGrid>
      <Show when={endless.count() && !shown().length}><p class="muted center">{filterText('noMatch')}</p></Show>
      <Show when={customizing()}>
        <CustomDialog settings={{ difficulty: 'mixed', feats: endless.options().pick }} tilings={endless.options().tilings} onCancel={() => setCustomizing(false)}
          onGenerate={(s) => { endless.setOptions({ ...endless.options(), pick: s.feats, tilings: s.tilings }); setCustomizing(false); setGenerating(s); }} />
      </Show>
      <Show when={generating()}>
        {(s) => <GeneratingDialog settings={s()} onDone={(l) => { setGenerating(null); navigate(`/hive/endless/${l.id}`); }} onClose={() => setGenerating(null)} />}
      </Show>
    </>
  );
}
