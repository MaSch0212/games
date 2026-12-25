// The edit view of the home page (/#edit): a star and an eye for every game. Each tap counts and is saved at once, but
// every game stays where it is, so that nothing moves under the finger; they go to their groups when the view is closed.
import { createMemo, For, onMount, Show, untrack } from 'solid-js';
import { gameTitle, type Game } from '../shared/games';
import { createI18n } from '../shared/i18n';
import { arrange, myGames } from '../shared/my-games';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { FitLine } from '../shared/ui/FixedValue';
import { GameArt } from './GameArt';
import { GameName, Group, isFew } from './Games';

const { t } = createI18n({
  en: {
    title: 'Edit games', done: 'Done', hint: 'Star the games you want first. Hidden games keep their progress and leave today’s count.',
    favorites: 'Favorites', more: 'More games', all: 'All games', hidden: 'Hidden', star: 'Favorite: {game}', hide: 'Hide {game}',
  },
  de: {
    title: 'Spiele bearbeiten', done: 'Fertig', hint: 'Markiere mit dem Stern, was oben stehen soll. Ausgeblendete Spiele behalten ihren Fortschritt und zählen bei den Tagesaufgaben nicht mit.',
    favorites: 'Favoriten', more: 'Weitere Spiele', all: 'Alle Spiele', hidden: 'Ausgeblendet', star: 'Favorit: {game}', hide: '{game} ausblenden',
  },
});

/** The view's name: on phones it takes the place of the page's title, with Done beside it. */
export const editTitle = () => t('title');
export const DoneButton = (props: { onDone: () => void }) => <Button class="home-done" kind="gold" icon="check" sfx="close" onClick={() => props.onDone()}>{t('done')}</Button>;

const Switches = (props: { id: string; title: string }) => (
  <span class="home-switches">
    <Button class="home-star" shape="round" icon="star" label={t('star', { game: props.title })} pressed={myGames.isFavorite(props.id)} onClick={() => myGames.toggleFavorite(props.id)} />
    <Button class="home-eye" shape="round" icon={myGames.isHidden(props.id) ? 'eye-off' : 'eye'} label={t('hide', { game: props.title })} pressed={myGames.isHidden(props.id)} onClick={() => myGames.toggleHidden(props.id)} />
  </span>
);

/** `small`: as on phones, a list with a row per game. `focus`: opened from the page, so the focus goes along. */
export function EditGames(props: { games: Game[]; small: boolean; focus: boolean; onDone: () => void }) {
  let box!: HTMLDivElement;
  onMount(() => { if (props.focus) box.focus({ preventScroll: true }); });
  // the lists as they were when the view opened: what is tapped here moves nothing
  const lists = untrack(myGames.lists);
  const groups = createMemo(() => {
    const { favorites, more, hidden } = arrange(props.games.map((game) => ({ id: game.id, title: gameTitle(game), game })), lists);
    return [{ name: t('favorites'), games: favorites }, { name: t(favorites.length ? 'more' : 'all'), games: more }, { name: t('hidden'), games: hidden }].filter((g) => g.games.length);
  });
  const dim = (id: string) => (myGames.isHidden(id) ? '' : undefined);
  return (
    <div class="home-editing" role="region" aria-label={t('title')} tabIndex={-1} ref={box}>
      <Show when={props.small} fallback={
        <Card lit class="home-edit-head"><div><h2>{t('title')}</h2><p>{t('hint')}</p></div><DoneButton onDone={props.onDone} /></Card>
      }><p class="home-edit-hint">{t('hint')}</p></Show>
      <For each={groups()}>{(group) => (
        <Group name={group.name} title={group.name}>
          <Show when={props.small} fallback={
            <div class="home-tiles" data-few={isFew(props.games.length) ? '' : undefined}>
              <For each={group.games}>{(g) => (
                <article class="ui-card home-tile" aria-label={g.title} data-hidden={dim(g.id)}>
                  <span class="home-cover"><GameArt game={g.game} shape="cover" /></span>
                  <GameName game={g} />
                  <Switches id={g.id} title={g.title} />
                </article>
              )}</For>
            </div>
          }>
            <ul class="ui-card home-rows">
              <For each={group.games}>{(g) => (
                <li data-hidden={dim(g.id)}><span class="home-row-icon"><GameArt game={g.game} shape="icon" /></span><b><FitLine text={g.title} /></b><Switches id={g.id} title={g.title} /></li>
              )}</For>
            </ul>
          </Show>
        </Group>
      )}</For>
    </div>
  );
}
