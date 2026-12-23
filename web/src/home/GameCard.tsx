// A game on the home page: its picture, how far the player is, and the button that continues with the next level at once.
// A tap anywhere else on the card opens the game's own page.
import { A } from '@solidjs/router';
import { Show } from 'solid-js';
import { useCameFrom } from '../shared/BackLink';
import { holiday } from '../shared/holiday';
import { createI18n } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { layout } from '../shared/layout';
import { HolidayEdge } from '../shared/page/HolidayEdge';
import { theme } from '../shared/theme';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { Progress } from '../shared/ui/Progress';
import type { GameView } from './game';

/** An entry of web/public/games.json. */
export type Game = {
  id: string; title: string; path: string; icon?: string; beta?: boolean;
  description?: string; /** a few words of it, for smaller screens */ short?: string;
  /** the picture (16:9), and the one with the light board; coverShift: px it is moved out to the right where the text lies over its left side */
  cover?: string; coverLight?: string; coverShift?: number;
  i18n?: Record<string, { title?: string; description?: string; short?: string }>;
};

const { lang, t } = createI18n({
  en: {
    beta: 'Beta', betaTitle: 'Still in the works: levels and features may change',
    play: 'Play', level: 'Level {n}', go: 'Continue with level {n}', progress: '{done} of {total} levels', solved: 'Levels solved',
  },
  de: {
    betaTitle: 'Noch in Arbeit: Level und Funktionen können sich ändern',
    play: 'Spielen', level: 'Level {n}', go: 'Weiter mit Level {n}', progress: '{done} von {total} Leveln', solved: 'Gelöste Level',
  },
});
const number = (n: number) => n.toLocaleString(lang);

export const gameTitle = (g: Game) => g.i18n?.[lang]?.title ?? g.title;

/** `view`: null when the game's part did not load, its card leads to its page all the same; `waiting`: it is on its way. */
export function GameCard(props: { game: Game; view: GameView | null; waiting: boolean }) {
  const cameFrom = useCameFrom();
  const words = () => props.game.i18n?.[lang];
  const long = () => words()?.description ?? props.game.description;
  const wide = () => layout() === 'tablet-side' || layout() === 'desktop';
  const begun = () => !!props.view?.done && props.view.total > 0;
  // on phones there is room for one of them: what the game is, until the player has begun
  const line = () => (wide() ? long() : layout() === 'tablet' || (layout() === 'phone' && !begun() && !props.waiting) ? words()?.short ?? props.game.short ?? long() : undefined);
  const next = () => (begun() ? props.view!.next : null);
  const go = () => { const n = next()?.text; return n ? t('go', { n }) : t('play'); };
  const button = () => { const n = next()?.text; return !n || layout() === 'tablet' || wide() ? go() : layout() === 'phone' ? t('level', { n }) : n; };
  const cover = () => (theme() === 'light' ? props.game.coverLight ?? props.game.cover : props.game.cover);
  return (
    <Card class="home-game" label={gameTitle(props.game)} edge={<Show when={holiday() === 'christmas'}><HolidayEdge /></Show>}>
      <span class="home-cover">
        <Show when={cover()}>{(src) => <img src={src()} alt="" width="1200" height="675" style={{ '--shift': `${props.game.coverShift ?? 0}px` }} />}</Show>
        <Show when={props.game.beta}><span class="home-beta" title={t('betaTitle')}>{t('beta')}</span></Show>
      </span>
      <div class="home-game-text">
        <h2 style={{ '--game': `var(--ui-game-${props.game.id}, var(--ui-accent-text))` }}>
          <Icon name={props.game.icon ?? 'gamepad-2'} class="ui-i" />
          <A class="home-game-link" href={props.game.path}>{gameTitle(props.game)}</A>
        </h2>
        <Show when={line()}><p>{line()}</p></Show>
        <Show when={begun() && layout() !== 'phone-side'}>
          <div class="home-game-far">
            <span>{t('progress', { done: number(props.view!.done), total: number(props.view!.total) })}</span>
            <Progress value={props.view!.done} max={props.view!.total} label={t('solved')} />
          </div>
        </Show>
        {/* a new player starts with the first level; without anything known the way is the game's page */}
        <Button class={`home-go ${props.waiting ? 'home-go-waits' : ''}`.trim()} kind="gold" icon="play" href={props.view?.next?.href ?? props.game.path} state={props.view?.next ? cameFrom() : undefined}
          label={`${gameTitle(props.game)}: ${go()}`}>{button()}</Button>
      </div>
    </Card>
  );
}
