// The shelf: a small card per game with its ring, which opens that game. Favorites first and hidden games last; with many
// games the first ones only, until the rest is asked for.
import { createMemo, createSignal, For, Show } from 'solid-js';
import { layout } from '../shared/layout';
import { arrange, myGames } from '../shared/my-games';
import { Button } from '../shared/ui/Button';
import { countOf, fmt, Ring } from './parts';
import type { Def } from './store';
import { t } from './strings';

export type ShelfGame = { id: string; name: string; icon: string; defs: Def[] };

/** How many stand there at first: three rows on an upright phone, two or more everywhere else. */
const FEW = { phone: 9, wider: 12 };

export function Shelf(props: { games: ShelfGame[]; onGame: (id: string) => void }) {
  let tiles!: HTMLDivElement;
  const [all, setAll] = createSignal(false);
  const sorted = createMemo(() => { const a = arrange(props.games, myGames.lists()); return [...a.favorites, ...a.more, ...a.hidden]; });
  const few = () => (layout() === 'phone' ? FEW.phone : FEW.wider);
  const shown = () => (all() ? sorted() : sorted().slice(0, few()));
  const unfold = () => {
    const first = few();
    setAll(true);
    (tiles.children[first] as HTMLElement | undefined)?.focus(); // the button is gone: on with the first that came
  };
  return (
    <section class="ui-ach-shelf" aria-label={t('games')}>
      <h2>{t('games')}</h2>
      <div class="ui-ach-tiles" ref={tiles}>
        <For each={shown()}>{(g) => {
          const c = () => countOf(g.defs);
          const progress = () => t('progress', { n: fmt(c().done), goal: fmt(c().total) });
          return (
            <button type="button" class="ui-card ui-card-link ui-ach-tile" data-sfx="choose" aria-label={`${g.name}, ${progress()}`} onClick={() => props.onGame(g.id)}>
              <Ring game={g.id} icon={g.icon} value={c().tiers ? c().earned / c().tiers : 0} size={layout() === 'phone' ? 58 : 72} />
              <strong>{g.name}</strong>
              <small>{progress()}</small>
            </button>
          );
        }}</For>
      </div>
      <Show when={shown().length < sorted().length}>
        <Button sfx="open" onClick={unfold}>{t('showAll', { n: fmt(sorted().length) })}</Button>
      </Show>
    </section>
  );
}
