// The games on the home page: favorites, then the rest, as tiles with their cover on large screens and as icons on
// phones; a filter, the search where there are many, and the ways to the edit view.
import { A } from '@solidjs/router';
import { createEffect, createMemo, createSignal, For, on, Show, type JSX } from 'solid-js';
import { useCameFrom } from '../shared/back';
import { searchGames } from '../shared/games';
import { createI18n } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { layout } from '../shared/layout';
import { Button } from '../shared/ui/Button';
import { Choice } from '../shared/ui/Choice';
import { FitLine } from '../shared/ui/FixedValue';
import { Progress } from '../shared/ui/Progress';
import { TextField } from '../shared/ui/TextField';
import { GameArt } from './GameArt';
import type { Shown } from './pick';
import { daysOf, gameColour, sayToday, stateOf, statusOf, TodaySign } from './signs';
import { Snow } from '../shared/page/HolidayEdge';
import '../shared/ui/card.css';

const { lang, t } = createI18n({
  en: {
    favorites: 'Favorites', more: 'More games', all: 'All games', find: 'Find a game', which: 'Which games', every: 'All', open: 'Open today', edit: 'Edit', editGames: 'Edit games',
    none: 'No game fits.', showAll: 'Show all', hidden: '{n} hidden games', hiddenOne: '1 hidden game',
    beta: 'Beta', betaTitle: 'Still in the works: levels and features may change', progress: '{done} of {total} levels', solved: 'Levels solved',
  },
  de: {
    favorites: 'Favoriten', more: 'Weitere Spiele', all: 'Alle Spiele', find: 'Spiel suchen', which: 'Welche Spiele', every: 'Alle', open: 'Heute offen', edit: 'Bearbeiten', editGames: 'Spiele bearbeiten',
    none: 'Kein Spiel passt.', showAll: 'Alle zeigen', hidden: '{n} ausgeblendete Spiele', hiddenOne: '1 ausgeblendetes Spiel',
    betaTitle: 'Noch in Arbeit: Level und Funktionen können sich ändern', progress: '{done} von {total} Leveln', solved: 'Gelöste Level',
  },
});
/** The groups' names, here and in the edit view; the rest is all there is without favorites. */
export const favoritesName = () => t('favorites');
export const restName = (favorites: boolean) => t(favorites ? 'more' : 'all');
const number = (n: number) => n.toLocaleString(lang);

const SEARCH_FROM = 9; // games: fewer are seen at a glance
const FEW = 5; // games: up to so many are drawn larger
export const isFew = (n: number) => n <= FEW;

/** Its line icon and its name, on a tile. */
export const GameName = (props: { game: { id: string; title: string; game: { icon?: string } } }) => (
  <span class="home-name" style={{ '--game': gameColour(props.game) }}><Icon name={props.game.game.icon ?? 'gamepad-2'} class="ui-i" /><FitLine text={props.game.title} /></span>
);

/** A game on large screens. Its upper part opens the game's page, its lower line today's challenge. */
export function GameTile(props: { game: Shown }) {
  const cameFrom = useCameFrom();
  const g = () => props.game, view = () => props.game.view;
  const far = () => (view()?.done ? `: ${t('progress', { done: number(view()!.done), total: number(view()!.total) })}` : '');
  const say = () => `${g().title}${g().game.beta ? `, ${t('beta')}` : ''}${far()}`;
  const streak = () => view()?.streak ?? 0;
  return (
    <article class="ui-card home-tile" aria-label={g().title}>
      <Snow />
      <A class="home-tile-game" href={g().path} aria-label={say()} title={g().title + far()}>
        <span class="home-cover">
          <GameArt game={g().game} shape="cover" />
          <Show when={g().game.beta}><span class="home-beta" title={t('betaTitle')}>{t('beta')}</span></Show>
        </span>
        <GameName game={g()} />
        <span class="home-tile-far" data-known={view() ? '' : undefined}><Progress value={view()?.done ?? 0} max={view()?.total ?? 1} label={t('solved')} /></span>
      </A>
      <A class="home-tile-today" href={view()?.todayHref ?? `${g().path}#daily`} state={cameFrom()}
        aria-label={[sayToday(g()), stateOf(g()) === 'open' && statusOf(g()), streak() > 0 && daysOf(streak())].filter(Boolean).join('. ')}>
        <TodaySign today={stateOf(g())} />
        <span>{statusOf(g())}</span>
        <Show when={streak()}>{(n) => <span class="home-streak" title={daysOf(n())}><Icon name="flame" class="ui-i" />{n()}</span>}</Show>
      </A>
    </article>
  );
}

/** A game on phones: it opens the game's page, its sign says how today's challenge stands. */
export const GameIcon = (props: { game: Shown }) => (
  <A class="home-icon" href={props.game.path} aria-label={sayToday(props.game)}>
    <span class="home-icon-face"><GameArt game={props.game.game} shape="icon" /><TodaySign today={stateOf(props.game)} /></span>
    <span class="home-icon-name"><FitLine text={props.game.title} least={13} /></span>
  </A>
);

/** Games under a title. `title` left out: it stands in the bar above. */
export const Group = (props: { name: string; title?: string; children: JSX.Element }) => (
  <section class="home-group" aria-label={props.name}><Show when={props.title}><h2>{props.title}</h2></Show>{props.children}</section>
);

/** `hidden`: how many there are; `small`: as on phones. */
export function Games(props: { favorites: Shown[]; more: Shown[]; hidden: number; small: boolean; onEdit: () => void }) {
  let bar!: HTMLDivElement, list!: HTMLDivElement;
  const [text, setText] = createSignal('');
  /** The games whose challenge waited when "Open today" was tapped, in the order shown; null: all games. */
  const [open, setOpen] = createSignal<string[] | null>(null);
  const [height, setHeight] = createSignal<number>();
  const every = createMemo(() => [...props.favorites, ...props.more]);
  const waiting = () => every().filter((g) => stateOf(g) === 'open').map((g) => g.id);

  // one solved meanwhile stays until the filter is tapped again; one that answers later joins at the end
  createEffect(() => {
    const now = open();
    if (!now) return;
    const late = waiting().filter((id) => !now.includes(id));
    if (late.length) setOpen([...now, ...late]);
  });

  const narrow = (words: string, only: string[] | null) => {
    // the list keeps its height, up to the window's: a page that gets shorter would move the field away under the finger
    if (height() === undefined && list.offsetHeight) setHeight(Math.min(list.offsetHeight, innerHeight));
    setText(words);
    setOpen(only);
    if (!words.trim() && !only) setHeight(undefined);
  };
  createEffect(on(layout, () => setHeight(undefined), { defer: true }));

  const showAll = () => {
    narrow('', null);
    bar.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus(); // the button that was tapped is gone
  };

  const fits = (games: Shown[]) => {
    const now = open(), some = now ? now.flatMap((id) => games.find((g) => g.id === id) ?? []) : games;
    return searchGames(some.map((g) => ({ name: g.title, g })), text()).map((x) => x.g);
  };
  const favorites = createMemo(() => fits(props.favorites)), more = createMemo(() => fits(props.more));
  const moreName = () => restName(props.favorites.length > 0);
  /** The first title stands beside the filter on large screens. */
  const barTitle = () => (favorites().length ? favoritesName() : more().length ? moreName() : restName(false));

  const Items = (p: { games: Shown[] }) => (
    <div class={props.small ? 'home-icons' : 'home-tiles'} data-few={isFew(every().length) ? '' : undefined}>
      <For each={p.games}>{(g) => <Show when={props.small} fallback={<GameTile game={g} />}><GameIcon game={g} /></Show>}</For>
    </div>
  );
  return (
    <div class="home-games">
      <div class="home-bar" ref={bar}>
        <Show when={!props.small}><h2>{barTitle()}</h2></Show>
        <Show when={every().length >= SEARCH_FROM}>
          <TextField label={t('find')} hideLabel icon="search" type="search" placeholder={t('find')} value={text()} onInput={(v) => narrow(v, open())} />
        </Show>
        <Choice label={t('which')} options={[{ id: 'all', name: t('every') }, { id: 'open', name: t('open') }]} value={open() ? 'open' : 'all'} onChange={(v) => narrow(text(), v === 'open' ? waiting() : null)} />
        <Button class="home-edit" icon="pencil" shape={props.small ? 'round' : 'pill'} label={t('editGames')} sfx="open" onClick={() => props.onEdit()}>{props.small ? undefined : t('edit')}</Button>
      </div>
      <div class="home-list" ref={list} style={{ 'min-height': height() ? `${height()}px` : undefined }}>
        <Show when={favorites().length}><Group name={favoritesName()} title={props.small ? favoritesName() : undefined}><Items games={favorites()} /></Group></Show>
        <Show when={more().length}><Group name={moreName()} title={props.small || favorites().length ? moreName() : undefined}><Items games={more()} /></Group></Show>
        <Show when={!favorites().length && !more().length}>
          <div class="home-none"><p role="status">{t('none')}</p><Button icon="x" onClick={showAll}>{t('showAll')}</Button></div>
        </Show>
      </div>
      <Show when={props.hidden}>
        <Button class="home-hidden" icon="eye-off" sfx="open" onClick={() => props.onEdit()}>{props.hidden === 1 ? t('hiddenOne') : t('hidden', { n: props.hidden })}</Button>
      </Show>
    </div>
  );
}
