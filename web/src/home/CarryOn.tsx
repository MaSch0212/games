// Home's way back into the game played last: one card with its cover on large screens, on phones a row with up to three.
import { A } from '@solidjs/router';
import { For, Show } from 'solid-js';
import { useCameFrom } from '../shared/back';
import { createI18n } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { Snow } from '../shared/page/HolidayEdge';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { FitLine } from '../shared/ui/FixedValue';
import { GameArt } from './GameArt';
import type { Shown } from './pick';
import { gameColour } from './signs';

const { t } = createI18n({
  en: { title: 'Carry on', play: 'Play', level: 'Level {n}', go: 'Continue with level {n}' },
  de: { title: 'Weiterspielen', play: 'Spielen', level: 'Level {n}', go: 'Weiter mit Level {n}' },
});

/** Where it goes on: the next level, or the game's page when there is none. A player who has not begun gets "Play" instead of a number. */
const wayOf = (g: Shown) => {
  const next = g.view?.next, n = g.view?.done ? next?.text : undefined;
  return { href: next?.href ?? g.path, level: !!next, short: n ? t('level', { n }) : t('play'), long: n ? t('go', { n }) : t('play') };
};

/** `games`: the one played last first; `row`: as on phones. */
export function CarryOn(props: { games: Shown[]; row: boolean }) {
  const cameFrom = useCameFrom();
  const state = (g: Shown) => (wayOf(g).level ? cameFrom() : undefined);
  return (
    <Show when={props.row} fallback={
      <Card class="home-carry" label={t('title')} edge={<Snow />}>
        <Show when={props.games[0]}>{(g) => (
          <>
            <span class="home-carry-cover"><GameArt game={g().game} shape="cover" /></span>
            <h2 style={{ '--game': gameColour(g()) }}><Icon name={g().game.icon ?? 'gamepad-2'} class="ui-i" /><FitLine text={g().title} least={18} /></h2>
            <Button kind="gold" icon="play" href={wayOf(g()).href} state={state(g())} label={`${g().title}: ${wayOf(g()).long}`}>{wayOf(g()).long}</Button>
          </>
        )}</Show>
      </Card>
    }>
      <section class="home-carries" aria-label={t('title')}>
        <h2>{t('title')}</h2>
        <div class="home-carry-row">
          <For each={props.games}>{(g, i) => (
            <A class="ui-card ui-card-link home-carry-card" href={wayOf(g).href} state={state(g)} aria-label={`${g.title}: ${wayOf(g).long}`}>
              <Snow />
              <span class="home-carry-icon"><GameArt game={g.game} shape="icon" /></span>
              <span class="home-carry-words"><b><FitLine text={g.title} /></b><span>{wayOf(g).short}</span></span>
              {/* only the first is gold: one main thing on a screen */}
              <span class={`home-play ${i() ? 'ui-raised' : 'ui-gold'}`} aria-hidden="true"><Icon name="play" class="ui-i" /></span>
            </A>
          )}</For>
        </div>
      </section>
    </Show>
  );
}
