// What a game's daily challenge says of itself on the home page: its small sign, and how it stands in words.
import { Match, Switch } from 'solid-js';
import { createI18n } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import type { Today } from './game';
import type { Shown } from './pick';

const { t } = createI18n({
  en: {
    open: 'today’s challenge, waiting', solved: 'today’s challenge, solved', none: 'today’s challenge is not there yet',
    done: 'Solved', soon: 'Not there yet', days: '{n}\u00a0days in a row', day: '1\u00a0day in a row',
  },
  de: {
    open: 'heutige Tagesaufgabe, noch offen', solved: 'heutige Tagesaufgabe, gelöst', none: 'die heutige Tagesaufgabe ist noch nicht da',
    done: 'Gelöst', soon: 'Noch nicht da', days: '{n}\u00a0Tage in Folge', day: '1\u00a0Tag in Folge',
  },
});

/** A game's own colour, for its icon. */
export const gameColour = (g: { id: string }) => `var(--ui-game-${g.id}, var(--ui-accent-text))`;

/** A game nothing is known of counts as one whose challenge is not there yet. */
export const stateOf = (g: Shown): Today => g.view?.today ?? 'none';
/** "Solved", how hard it is, or that it is not there yet. */
export const statusOf = (g: Shown) => (stateOf(g) === 'none' ? t('soon') : stateOf(g) === 'solved' ? t('done') : g.view!.tier ?? '');
export const daysOf = (n: number) => t(n === 1 ? 'day' : 'days', { n });
/** "Crates: today’s challenge, waiting" */
export const sayToday = (g: Shown) => `${g.title}: ${t(stateOf(g))}`;

/** A tick once it is solved, "!" while it waits, nothing while there is none. Its words are on the link it stands on. */
export const TodaySign = (props: { today: Today }) => (
  <Switch>
    <Match when={props.today === 'solved'}><i class="home-sign" data-today="solved" aria-hidden="true"><Icon name="check" class="ui-i" /></i></Match>
    <Match when={props.today === 'open'}><i class="home-sign" data-today="open" aria-hidden="true">!</i></Match>
  </Switch>
);
