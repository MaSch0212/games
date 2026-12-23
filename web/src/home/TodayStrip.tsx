// The first card of the home page: today's challenge of every game in one place, with a tick once it is solved and "!"
// while it waits. Pim looks happier the more of them are solved. On a holiday its greeting takes the title's place.
import { For, Show } from 'solid-js';
import { useCameFrom } from '../shared/BackLink';
import { useGreeting } from '../shared/Festive';
import { createI18n } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { layout } from '../shared/layout';
import { HolidayEdge } from '../shared/page/HolidayEdge';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { Pim } from '../shared/ui/Pim';
import type { GameView, Today } from './game';

const { t } = createI18n({
  en: {
    title: 'Today’s challenges', sub: 'One new level a day in every game.',
    open: '{game}: today’s challenge, waiting', solved: '{game}: today’s challenge, solved', none: '{game}: today’s challenge is not there yet',
    done: 'Solved', soon: 'Not there yet', days: '{n} days in a row', day: '1 day in a row', days0: '0 days',
  },
  de: {
    title: 'Heutige Herausforderungen', sub: 'Jeden Tag ein neues Level in jedem Spiel.',
    open: '{game}: heutige Herausforderung, noch offen', solved: '{game}: heutige Herausforderung, gelöst', none: '{game}: Die heutige Herausforderung ist noch nicht da',
    done: 'Gelöst', soon: 'Noch nicht da', days: '{n} Tage in Folge', day: '1 Tag in Folge', days0: '0 Tage',
  },
});

export type TodayGame = { id: string; title: string; icon: string; path: string; view: GameView | null };

const PIM = { phone: 104, 'phone-side': 90, tablet: 136, 'tablet-side': 136, desktop: 150 };

export function TodayStrip(props: { games: TodayGame[] }) {
  const cameFrom = useCameFrom();
  const greeting = useGreeting();
  /** Room for a line below the title, and for more than the name on a button. */
  const roomy = () => layout() === 'tablet-side' || layout() === 'desktop';
  const named = () => roomy() || layout() === 'tablet';
  const heading = () => { const g = greeting(); return !g ? t('title') : roomy() ? g.title : g.short; };
  const solved = () => props.games.filter((g) => g.view?.today === 'solved').length;
  const all = () => solved() > 0 && solved() === props.games.length;
  const streak = (n: number) => t(n === 0 ? 'days0' : n === 1 ? 'day' : 'days', { n });
  const line = (v: GameView | null) => (!v || v.today === 'none' ? t('soon') : `${v.today === 'solved' ? t('done') : v.tier} · ${streak(v.streak)}`);
  const today = (v: GameView | null): Today => v?.today ?? 'none';
  return (
    <Card lit class="home-today" label={t('title')} edge={<HolidayEdge />}>
      {/* made anew when all are solved: he hops then */}
      <Show when={all()} fallback={<Pim size={PIM[layout()]} mood={solved() ? 'happy' : 'idle'} motion="bob" />}>
        <Pim size={PIM[layout()]} mood="happy" motion="hop" />
      </Show>
      <div class="home-today-text">
        <h2 classList={{ 'home-today-live': !!greeting()?.live }}>{heading()}</h2>
        <Show when={roomy()}><p>{greeting()?.sub ?? t('sub')}</p></Show>
      </div>
      <div class="home-days">
        <For each={props.games}>
          {(g) => (
            <span class="home-day" data-today={today(g.view)} style={{ '--game': `var(--ui-game-${g.id}, var(--ui-accent-text))` }}>
              <Button shape={named() ? 'pill' : 'tile'} icon={g.icon} href={g.view?.todayHref ?? `${g.path}#daily`} state={cameFrom()}
                label={t(today(g.view), { game: g.title }) + (named() && today(g.view) !== 'none' ? `. ${line(g.view)}` : '')}>
                <b>{g.title}</b>
                <Show when={named()}><small>{line(g.view)}</small></Show>
              </Button>
              <Show when={today(g.view) !== 'none'}>
                <i class="home-day-sign" aria-hidden="true"><Show when={today(g.view) === 'solved'} fallback="!"><Icon name="check" class="ui-i" /></Show></i>
              </Show>
            </span>
          )}
        </For>
      </div>
    </Card>
  );
}
