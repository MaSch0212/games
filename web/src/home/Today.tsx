// Today's challenges of all games in one card: how many are solved, a mark for each, and which to play next. Pim looks
// happier the more of them are solved. On a holiday its greeting comes first, and the title stands below it. The card
// keeps the size of its layout whatever stands in it (home.css).
import { For, Match, Show, Switch } from 'solid-js';
import { useCameFrom } from '../shared/back';
import { useGreeting } from '../shared/Festive';
import { createI18n } from '../shared/i18n';
import { layout } from '../shared/layout';
import { HolidayEdge } from '../shared/page/HolidayEdge';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { FitLine } from '../shared/ui/FixedValue';
import { Pim } from '../shared/ui/Pim';
import { Progress } from '../shared/ui/Progress';
import type { Shown, TodayNumbers } from './pick';
import { gameColour, sayToday, stateOf, statusOf, TodaySign } from './signs';

const { t } = createI18n({
  en: {
    title: 'Today’s challenges', count: '{done} of {total}', solved: '{done} of {total} solved', bar: 'Solved today', next: 'Next: {game}',
    all: 'All solved. New ones come tomorrow.', none: 'Not there yet. Look again in a while.', rest: 'The rest is not there yet.',
  },
  de: {
    title: 'Tagesaufgaben', count: '{done} von {total}', solved: '{done} von {total} gelöst', bar: 'Heute gelöst', next: 'Nächste: {game}',
    all: 'Alles gelöst. Morgen gibt es neue.', none: 'Noch nicht da. Schau später noch einmal vorbei.', rest: 'Der Rest ist noch nicht da.',
  },
});

const MARKS = 30; // games: more marks in a row would be too thin to be told apart
const NEXT = 3; // buttons on a phone
/** The size of his picture; he himself is about half as wide. */
const PIM = 192;

/** `small`: as on phones, with up to three games as tiles in place of one button. */
export function Today(props: { games: Shown[]; today: TodayNumbers; small: boolean }) {
  const cameFrom = useCameFrom();
  const greeting = useGreeting();
  const roomy = () => layout() === 'tablet-side' || layout() === 'desktop';
  const numbers = () => ({ done: props.today.solved, total: props.today.total });
  const all = () => props.today.total > 0 && props.today.solved === props.today.total;
  const next = () => props.today.next.slice(0, props.small ? NEXT : 1).flatMap((id) => props.games.find((g) => g.id === id) ?? []);
  /** Its words begin with the ones to be seen, so that it can be called by them. */
  const say = (g: Shown) => (stateOf(g) !== 'open' ? sayToday(g) : `${props.small ? sayToday(g) : t('next', { game: sayToday(g) })}. ${statusOf(g)}`);
  const Title = () => <FitLine text={t('title')} />;
  return (
    <Card lit class="home-today" label={t('title')} edge={<HolidayEdge />}>
      <Show when={roomy()}>
        {/* made anew when all are solved: he hops then */}
        <Show when={all()} fallback={<Pim size={PIM} mood={props.today.solved ? 'happy' : 'idle'} motion="bob" />}>
          <Pim size={PIM} mood="happy" motion="hop" />
        </Show>
      </Show>
      <Show when={greeting()}>
        {(g) => (
          <div class="home-greeting">
            <h2 classList={{ 'home-greeting-live': g().live && !roomy() }}><FitLine text={roomy() ? g().title : g().short} /></h2>
            <Show when={roomy() && g().sub}><p classList={{ 'home-greeting-live': g().live }}><FitLine text={g().sub!} /></p></Show>
          </div>
        )}
      </Show>
      <div class="home-today-head">
        <Show when={greeting()} fallback={<h2><Title /></h2>}><p><Title /></p></Show>
        <span class="home-today-count">{t('count', numbers())}</span>
      </div>
      <Show when={props.today.marks.length <= MARKS} fallback={<Progress value={props.today.solved} max={props.today.total} label={t('bar')} />}>
        <span class="home-marks" role="img" aria-label={t('solved', numbers())}><For each={props.today.marks}>{(m) => <i data-today={m} />}</For></span>
      </Show>
      {/* what waited when the page settled keeps its place here, also once it is solved (home/pick.ts) */}
      <div class="home-next">
        <Switch fallback={
          <For each={next()}>{(g) => (
            <span class="home-next-game" data-today={stateOf(g)} style={{ '--game': gameColour(g) }}>
              <Button shape={props.small ? 'tile' : 'pill'} icon={g.game.icon ?? 'gamepad-2'} href={g.view?.todayHref ?? `${g.path}#daily`} state={cameFrom()}
                label={say(g)}>
                <Show when={props.small} fallback={<>{stateOf(g) === 'open' ? t('next', { game: g.title }) : g.title} <small>{statusOf(g)}</small></>}><FitLine text={g.title} least={13} /></Show>
              </Button>
              <Show when={stateOf(g) === 'solved'}><TodaySign today="solved" /></Show>
            </span>
          )}</For>
        }>
          <Match when={all()}><p>{t('all')}</p></Match>
          <Match when={props.today.none}><p>{t('none')}</p></Match>
          <Match when={!next().length}><p>{t('rest')}</p></Match>
        </Switch>
      </div>
    </Card>
  );
}
