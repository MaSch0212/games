// The holiday levels in the overview: a card on Levels while a holiday is on, and Challenges, Holidays. There a wide page
// has the holidays in a list on the left, the one that is on first, and the chosen one's board on the right; upright the
// board comes first and the list is below it.
import { createMemo, createSignal, For, onMount, Show } from 'solid-js';
import { OUTFIT_OF, wardrobe } from '../../crates/state/outfit';
import { localToday } from '../../crates/state/daily';
import { formatDate } from '../../crates/dates';
import { now } from '../holiday';
import { layout } from '../layout';
import { calm } from '../motion';
import { previousPage } from '../page';
import { HolidayEdge } from '../page/HolidayEdge';
import { Loading, Skeleton } from '../ui/Loading';
import { Pim } from '../ui/Pim';
import { OfflineLine, StateCard } from '../ui/StateCard';
import type { Hub, HubGame, HubView } from './game';
import { HolidayBoard, nextOf, Piece, solvedOf, totalOf, type BoardSet, type HubHolidays } from './HolidayBoard';
import { countText, pieceName, setName, t } from './holidays-strings';
import { LevelCard } from './LevelCard';
import { SeasonCard } from './SeasonCard';
import { t as hubText } from './strings';
import './holidays.css';

const keyOf = (s: BoardSet) => `${s.holiday}-${s.year}`;
const isOn = (s: BoardSet, today: string) => s.from <= today && today <= s.to;

/** The holiday's own sign: a door with its number, or one of its pieces. */
const Sign = (props: { set: BoardSet; n: number }) => (
  <Show when={props.set.holiday === 'christmas'} fallback={<Piece holiday={props.set.holiday} done n={1} />}><b class="ui-door-sign">{props.n}</b></Show>
);
const signNumber = (game: HubGame, holidays: HubHolidays, s: BoardSet, today: string) => nextOf(game, holidays, s, today)?.n ?? s.levels.at(-1)?.n ?? 1;

/** On Levels while a holiday is on: leads to its board. */
export function HolidayCard(props: { game: HubGame; holidays: HubHolidays }) {
  onMount(() => props.holidays.refresh());
  const today = createMemo(() => localToday(now()));
  const set = createMemo(() => props.holidays.sets().find((s) => isOn(s, today())));
  return (
    <Show when={set()}>
      {(s) => {
        const next = () => nextOf(props.game, props.holidays, s(), today());
        const door = () => (s().holiday === 'christmas' && next()?.day === today() ? `${t('doorOpen', { n: next()!.n })} · ` : '');
        return (
          <SeasonCard holiday={s().holiday} href={`${props.game.path}#holidays`} icon={<Sign set={s()} n={signNumber(props.game, props.holidays, s(), today())} />}
            title={t(`levels.${s().holiday}`)} text={door() + countText(s().holiday, solvedOf(props.game, s()), totalOf(s().holiday))} />
        );
      }}
    </Show>
  );
}

/** The holiday picked in each game, shown again on coming back from one of its levels. From the home page the one that is on comes first again. */
const kept = new Map<string, string>();

function holidays(hub: Hub, source: HubHolidays) {
  const { game } = hub;
  const upright = () => layout() === 'phone' || layout() === 'tablet';
  const today = createMemo(() => localToday(now()));
  const on = createMemo(() => source.sets().find((s) => isOn(s, today())) ?? null);
  const past = createMemo(() => source.sets().filter((s) => s.to < today()));
  const [picked, setPicked] = createSignal(previousPage() === 'home' ? undefined : kept.get(game.id));
  const shown = createMemo(() => [...(on() ? [on()!] : []), ...past()].find((s) => keyOf(s) === picked()) ?? on() ?? past()[0] ?? null);
  const empty = () => !shown();
  onMount(() => source.refresh());

  const pick = (s: BoardSet) => {
    setPicked(keyOf(s));
    kept.set(game.id, keyOf(s));
    requestAnimationFrame(() => { // to the board, when it is not in sight
      const board = document.querySelector<HTMLElement>('.ui-holiday-board');
      if (!board) return;
      const top = board.getBoundingClientRect().top;
      if (top < 0 || top > innerHeight / 2) board.scrollIntoView?.({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
      if (upright()) board.querySelector('h2')?.focus({ preventScroll: true }); // the card pressed may be gone from the list
    });
  };

  const Item = (p: { set: BoardSet; on?: boolean }) => {
    const n = () => solvedOf(game, p.set), total = totalOf(p.set.holiday), chosen = () => shown() === p.set;
    const outfit = OUTFIT_OF[p.set.holiday];
    return (
      <SeasonCard title={setName(p.set)} text={p.on ? `${t('now')} · ${countText(p.set.holiday, n(), total)}` : countText(p.set.holiday, n(), total, false)}
        holiday={p.on || chosen() ? p.set.holiday : undefined} chosen={chosen()} done={n() >= total} onClick={() => pick(p.set)}
        icon={<Show when={!p.on && wardrobe.has(outfit)} fallback={<div data-holiday={p.set.holiday}><Sign set={p.set} n={p.on ? signNumber(game, source, p.set, today()) : 24} /></div>}><Pim size={48} outfit={outfit} /></Show>} />
    );
  };
  /** The one that is on stands in the list beside its board; below the board only while another one is shown. */
  const List = () => (
    <div class="ui-holidays" role="group" aria-label={t('list')}>
      <Show when={!upright() || shown() !== on() ? on() : null}>{(s) => <Item set={s()} on />}</Show>
      <Show when={past().length}><h2>{t('past')}</h2></Show>
      <For each={past()}>{(s) => <Item set={s} />}</For>
    </div>
  );
  /** The level to play next in the holiday that is on. */
  const Next = () => (
    <Show when={on()}>
      {(s) => (
        <Show when={nextOf(game, source, s(), today())}>
          {(l) => (
            <div class="ui-holiday-next">
              <LevelCard href={source.href(l())} kicker={s().holiday === 'christmas' && l().day === today() ? `${t('today')} · ${formatDate(today(), { weekday: 'long' })}` : hubText('nextUp')}
                title={pieceName(s().holiday, l().n)} tier={game.tier(l())} picture={game.picture(l())} edge={<HolidayEdge />} />
            </div>
          )}
        </Show>
      )}
    </Show>
  );

  return {
    aside: () => <Show when={!empty() && layout() !== 'phone'}><Next /><Show when={!upright()}><List /></Show></Show>,
    main: () => (
      <Loading when={empty() && (source.state() === 'idle' || source.state() === 'loading')} label={t('loading')} shapes={<Skeleton height={480} />}>
        <Show when={shown()} fallback={
          <Show when={source.state() === 'offline'} fallback={<StateCard mood="looking" title={t('none')} text={t('noneText')} />}>
            <StateCard mood="shocked" failed title={t('offline')} text={t('offlineText')} action={{ name: t('again'), icon: 'rotate-ccw', onClick: source.refresh }} />
          </Show>
        }>
          {(s) => (
            <>
              <Show when={source.state() === 'offline'}><OfflineLine text={t('saved')} onRetry={source.refresh} /></Show>
              <HolidayBoard set={s()} game={game} holidays={source} today={today()} />
              <p class="ui-holiday-about">{source.text(s().holiday)}</p>
              <Show when={upright() && past().length + (on() ? 1 : 0) > 1}><List /></Show>
            </>
          )}
        </Show>
      </Loading>
    ),
  };
}

export const holidaysView = (name: string, source: HubHolidays): HubView => ({ id: 'holidays', name, make: (hub) => holidays(hub, source) });
