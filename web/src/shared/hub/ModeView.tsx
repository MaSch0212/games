// What a mode without levels (Zen, Rush, …) looks like in the overview: a large card with the player's best and the way
// in, the first of its leaderboard, and three short rules. On wide screens the leaderboard stands on the left.
import { For, Show } from 'solid-js';
import { createI18n } from '../i18n';
import { Icon } from '../Icon';
import { layout, type Layout } from '../layout';
import { theme } from '../theme';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { BoardCard, useBoard } from './BoardCard';
import type { HubView, View } from './game';
import './mode-view.css';

const { t } = createI18n({ en: { how: 'How it works', start: 'Start', goOn: 'Continue' }, de: { how: 'So geht’s', start: 'Los', goOn: 'Weiterspielen' } });
const PLACES: Record<Layout, number> = { phone: 3, 'phone-side': 3, tablet: 5, 'tablet-side': 7, desktop: 7 };

export type Mode = {
  /** the game's id: its covers and its address; the mode is played at /<game>/<id> */
  game: string; id: string; name: string; icon: string;
  /** the colour of the card: red and in a hurry, or blue and calm */
  tone: 'rush' | 'zen';
  /** what `value` is, and a line below it */
  label: string; value: () => string; line: () => string;
  /** a board waits: the button says Continue */
  waiting?: () => boolean;
  /** how to be the first on the leaderboard */
  empty: string;
  rules: { icon: string; title: string; text: string }[];
};

export function modeView(mode: Mode): View {
  const board = useBoard(`${mode.game}-${mode.id}`);
  const wide = () => layout() === 'tablet-side' || layout() === 'desktop';
  const Board = () => <BoardCard of={board} name={mode.name} places={PLACES[layout()]} empty={mode.empty} quiet={!wide()} />;
  const Play = () => (
    <Card class="ui-mode-card" label={mode.name}>
      <span class="ui-mode-picture"><img src={`/covers/${mode.game}${theme() === 'light' ? '-light' : ''}.webp`} alt="" draggable={false} /></span>
      <div class="ui-mode-text">
        <h2><Icon name={mode.icon} class="ui-i" />{mode.name}</h2>
        <span class="ui-mode-label">{mode.label}</span>
        <strong>{mode.value()}</strong>
        <p>{mode.line()}</p>
        <Button kind="gold" icon="play" href={`/${mode.game}/${mode.id}`}>{t(mode.waiting?.() ? 'goOn' : 'start')}</Button>
      </div>
    </Card>
  );
  const Rules = () => (
    <section class="ui-mode-rules" aria-label={t('how')}>
      <For each={mode.rules}>{(r) => <div><Icon name={r.icon} class="ui-i" /><span><strong>{r.title}</strong><span>{r.text}</span></span></div>}</For>
    </section>
  );
  return {
    aside: () => <div class="ui-mode" data-tone={mode.tone}><Show when={wide()} fallback={<Play />}><Board /></Show></div>,
    main: () => (
      <div class="ui-mode" data-tone={mode.tone}>
        <Show when={wide()}><Play /></Show>
        <div class="ui-mode-rest"><Show when={!wide()}><Board /></Show><Rules /></div>
      </div>
    ),
  };
}
/** The mode as a view of a tab, at #<id>. `opened`: when it is shown. */
export const modeAsView = (mode: Mode, opened?: () => void): HubView => ({ id: mode.id, name: mode.name, make: () => { opened?.(); return modeView(mode); } });
