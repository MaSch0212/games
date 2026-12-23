// What Rush (under Challenges) and Zen (under Endless) look like in the overview: a large card with the player's best and
// the way in, the first of the leaderboard, and three short rules. On wide screens the leaderboard stands on the left.
import { For, Show } from 'solid-js';
import type { View } from '../../shared/hub/game';
import { BoardCard, useBoard } from '../../shared/hub/BoardCard';
import { Icon } from '../../shared/Icon';
import { layout, type Layout } from '../../shared/layout';
import { Button } from '../../shared/ui/Button';
import { theme } from '../../shared/theme';
import { Card } from '../../shared/ui/Card';
import { t } from './arcade-strings';
import './arcade.css';

const PLACES: Record<Layout, number> = { phone: 3, 'phone-side': 3, tablet: 5, 'tablet-side': 7, desktop: 7 };

export type Mode = {
  id: 'rush' | 'zen'; icon: string;
  /** what `value` is, and a line below it */
  label: string; value: () => string; line: () => string;
  /** the word on the button */
  play: () => string;
  /** the icons of its three rules (their words: `<id>.1` and `<id>.1.text`) */
  rules: string[];
};

export function arcadeView(mode: Mode): View {
  const board = useBoard(`bubbles-${mode.id}`);
  const wide = () => layout() === 'tablet-side' || layout() === 'desktop';
  const Board = () => <BoardCard of={board} name={t(mode.id)} places={PLACES[layout()]} empty={t(`${mode.id}Empty`)} quiet={!wide()} />;
  const Play = () => (
    <Card class="ui-mode-card" label={t(mode.id)}>
      <span class="ui-mode-picture"><img src={theme() === 'light' ? '/covers/bubbles-light.webp' : '/covers/bubbles.webp'} alt="" draggable={false} /></span>
      <div class="ui-mode-text">
        <h2><Icon name={mode.icon} class="ui-i" />{t(mode.id)}</h2>
        <span class="ui-mode-label">{mode.label}</span>
        <strong>{mode.value()}</strong>
        <p>{mode.line()}</p>
        <Button kind="gold" icon="play" href={`/bubbles/${mode.id}`}>{mode.play()}</Button>
      </div>
    </Card>
  );
  const Rules = () => (
    <section class="ui-mode-rules" aria-label={t('how')}>
      <For each={mode.rules}>{(icon, i) => <div><Icon name={icon} class="ui-i" /><span><strong>{t(`${mode.id}.${i() + 1}`)}</strong><span>{t(`${mode.id}.${i() + 1}.text`)}</span></span></div>}</For>
    </section>
  );
  return {
    aside: () => <div class="ui-mode" data-mode={mode.id}><Show when={wide()} fallback={<Play />}><Board /></Show></div>,
    main: () => (
      <div class="ui-mode" data-mode={mode.id}>
        <Show when={wide()}><Play /></Show>
        <div class="ui-mode-rest"><Show when={!wide()}><Board /></Show><Rules /></div>
      </div>
    ),
  };
}
