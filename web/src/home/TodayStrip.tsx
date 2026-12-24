// The first card of the home page: today's challenge of every game in one place, with a tick once it is solved and "!"
// while it waits. Pim looks happier the more of them are solved. On a holiday its greeting comes first, and the title stands below it.
import { For, Show } from 'solid-js';
import { useCameFrom } from '../shared/back';
import { useGreeting } from '../shared/Festive';
import { createI18n } from '../shared/i18n';
import { Icon } from '../shared/Icon';
import { layout } from '../shared/layout';
import { HolidayEdge } from '../shared/page/HolidayEdge';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { FitLine } from '../shared/ui/FixedValue';
import { Pim } from '../shared/ui/Pim';
import type { GameView, Today } from './game';

const { t } = createI18n({
  en: {
    title: 'Today’s challenges', sub: 'One new level a day in every game.',
    open: '{game}: today’s challenge, waiting', solved: '{game}: today’s challenge, solved', none: '{game}: today’s challenge is not there yet',
    done: 'Solved', soon: 'Not there yet', days: '{n}\u00a0days in a row', day: '1\u00a0day in a row', days0: '0\u00a0days',
  },
  de: {
    title: 'Tagesaufgaben', sub: 'Jeden Tag ein neues Level in jedem Spiel.',
    open: '{game}: heutige Tagesaufgabe, noch offen', solved: '{game}: heutige Tagesaufgabe, gelöst', none: '{game}: Die heutige Tagesaufgabe ist noch nicht da',
    done: 'Gelöst', soon: 'Noch nicht da', days: '{n}\u00a0Tage in Folge', day: '1\u00a0Tag in Folge', days0: '0\u00a0Tage',
  },
});

export type TodayGame = { id: string; title: string; icon: string; path: string; view: GameView | null };

/** The size of his picture; he himself is about half as wide (home.css puts him on the card's lower edge). */
const PIM = { phone: 143, 'phone-side': 127, tablet: 195, 'tablet-side': 192, desktop: 192 };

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
        <h2 classList={{ 'home-today-live': !!greeting()?.live }}><FitLine text={heading()} /></h2>
        <Show when={greeting()} fallback={<Show when={roomy()}><p>{t('sub')}</p></Show>}>
          {(g) => <><p class="home-today-what">{t('title')}</p><Show when={roomy() && g().sub}>{(sub) => <p>{sub()}</p>}</Show></>}
        </Show>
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
