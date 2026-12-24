// The Endless tab's levels: how hard new ones may be, New level, the Options they are made with, and below (beside, on wide
// screens) all that were made so far, newest first. A game tells its store, its difficulties and what its Options hold.
import { useNavigate } from '@solidjs/router';
import { createMemo, createSignal, Show } from 'solid-js';
import { filterQuery } from '../LevelFilters';
import { layout } from '../layout';
import type { TierRange } from '../tier-range';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { RangeBar, type Stop } from '../ui/RangeBar';
import { StateCard } from '../ui/StateCard';
import type { AnyLevel, Hub, HubView, View } from './game';
import { LevelFilter, LevelList } from './LevelList';
import { LevelTile } from './LevelTile';
import { MakeLevel, type Job } from './MakeLevel';
import { OptionsDialog, summary, type OptionsOf } from './OptionsDialog';
import { changed, optionsAsked, type EndlessOptions } from './options';
import { t } from './endless-strings';
import { t as hubText } from './strings';
import './endless.css';

export type EndlessGame<S> = {
  /** web/src/<game>/state/endless.ts; `S`: how one level is made */
  store: {
    range(): TierRange; setRange(r: TierRange): void;
    options(): EndlessOptions; setOptions(o: EndlessOptions): void; readonly start: EndlessOptions;
    /** newest first, each with its number `n` */
    list(): AnyLevel[];
    /** how "New level" makes one now */
    random(): S; generate(how: S): Job<{ id: string }>;
  };
  /** the difficulties' names, Easy first; one after Master is marked with a flame */
  tiers: string[];
  options: OptionsOf;
  /** what the difficulties chosen mean for the Options */
  hint?: (r: TierRange) => string | undefined;
};

const stopsOf = (tiers: string[]): Stop[] => tiers.map((name, i) => (i < 5 ? { name, colour: `var(--ui-tier-${i + 1})` } : { name, colour: 'var(--ui-tier-extreme)', icon: 'flame' }));

function view<S>(hub: Hub, g: EndlessGame<S>): View {
  const { game, filters } = hub, { store } = g, navigate = useNavigate();
  const [open, setOpen] = createSignal(optionsAsked()), [making, setMaking] = createSignal(false);
  const all = createMemo(() => store.list());
  const shown = createMemo(() => all().map((level, i) => ({ level, i })).filter(({ level }) => filters.passes(level)));
  const set = () => changed(store.options(), store.start);
  const wide = () => layout() === 'tablet-side' || layout() === 'desktop';
  const href = (l: { id: string }) => `${game.path}/endless/${l.id}${filterQuery(filters.state.show)}`;
  return {
    corner: () => <Show when={layout() === 'phone-side' && all().length}><LevelFilter hub={hub} levels={all()} every={t('everyLevel')} /></Show>,
    aside: () => (
      <>
        <Card class="ui-new-level" label={t('newLevel')}>
          <RangeBar label={t('difficulty')} fromLabel={t('easiest')} toLabel={t('hardest')} stops={stopsOf(g.tiers)} value={[store.range()[0] - 1, store.range()[1] - 1]}
            onChange={([a, b]) => store.setRange([a + 1, b + 1])} />
          <div class="ui-new-level-buttons">
            <Button icon="play" kind="gold" sfx="open" onClick={() => setMaking(true)}>{t('newLevel')}</Button>
            <Button icon="sliders-horizontal" class={set() ? 'ui-options-set' : ''} popup="dialog" expanded={open()} sfx="open" onClick={() => setOpen(true)}>
              {t('options')}<Show when={set()}><i class="ui-options-dot" role="img" aria-label={t('changed')} /></Show>
            </Button>
          </div>
          <Show when={set()}>
            <div class="ui-new-level-set"><span>{summary(g.options, store.options(), store.start)}</span><Button kind="quiet" onClick={() => store.setOptions(store.start)}>{t('reset')}</Button></div>
          </Show>
        </Card>
        <Show when={wide()}><p class="ui-new-level-note">{t('checked')}</p></Show>
      </>
    ),
    main: () => (
      <>
        <Show when={all().length} fallback={<StateCard mood="happy" title={t('empty')} text={t('emptyText')} />}>
          <LevelList hub={hub} all={all()} every={t('everyLevel')} items={shown()} title={t('yours')}
            head={<Show when={filters.active()} fallback={all().length}>{shown().length === 1 ? hubText('matching1') : hubText('matching', { n: shown().length })}</Show>}>
            {({ level }) => <LevelTile n={level.n} href={href(level)} tier={game.tier(level)} badges={game.badges} result={game.result(level)} inPlay={game.inPlay?.(level)} />}
          </LevelList>
        </Show>
        <Show when={open()}>
          <OptionsDialog of={g.options} value={store.options()} start={store.start} hint={g.hint?.(store.range())} onSave={(o) => { store.setOptions(o); setOpen(false); }} onClose={() => setOpen(false)} />
        </Show>
        <Show when={making()}>
          <MakeLevel make={() => store.generate(store.random())} onClose={() => setMaking(false)} onOptions={() => { setMaking(false); setOpen(true); }} onDone={(l) => { setMaking(false); navigate(href(l)); }} />
        </Show>
      </>
    ),
  };
}

/** `name`: in the switch of the tab, when the game has another view there. */
export const endlessView = <S,>(name: string, g: EndlessGame<S>): HubView => ({ id: 'endless', name, make: (hub) => view(hub, g) });
