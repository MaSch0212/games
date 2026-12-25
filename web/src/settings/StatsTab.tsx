// The player's own statistics, all games together or one of them: time played, days, the last two weeks, the levels
// solved, and for all games the time per game.
import { createMemo, createResource, createSignal, For, Show, type JSX } from 'solid-js';
import { isAdmin, signedIn, signInEnabled } from '../shared/account';
import { useCameFrom } from '../shared/back';
import { gameTitle, loadGames, type Game } from '../shared/games';
import { KEPT_DAYS, localDay } from '../shared/playtime';
import { Snow } from '../shared/page/HolidayEdge';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { FixedValue } from '../shared/ui/FixedValue';
import { GamePicker } from '../shared/ui/GamePicker';
import { Loading, Skeleton } from '../shared/ui/Loading';
import { OfflineLine, StateCard } from '../shared/ui/StateCard';
import { Bars, Columns, type Bar } from '../stats/charts';
import { duration, shortDay } from '../stats/format';
import { accountStats, barsOf, gameName, localStats, type DaySeconds, type Mine, type MineGame } from '../stats/mine';
import { Part, Sides } from './parts';
import { lang, t } from './strings';

const fmt = (n: number) => n.toLocaleString(lang);
const time = (s: number) => duration(s, lang, true);
/** Beside a bar, which needs the room: whole hours from three on. */
const about = (s: number) => (s < 3 * 3600 ? time(s) : `${fmt(Math.round(s / 3600))} h`);

const Total = (props: { value: string; name: string; note?: string }) => (
  <div><FixedValue value={props.value} usual="41 h" /><strong>{props.name}</strong><Show when={props.note}><span>{props.note}</span></Show></div>
);

/** Without `streak` (an older server's numbers of one game) the days in a row are left out. */
function Totals(props: { seconds: number; secondsNote?: string; days: number; daysNote?: string; streak?: number; best?: number }) {
  return (
    <Card class="set-card set-totals" edge={<Snow />}>
      <Total value={time(props.seconds)} name={t('total')} note={props.secondsNote} />
      <Total value={fmt(props.days)} name={t(props.days === 1 ? 'playedDay' : 'days')} note={props.daysNote} />
      <Show when={props.streak !== undefined}>
        <Total value={props.streak === 1 ? t('day1') : t('dayN', { n: fmt(props.streak!) })} name={t('inARow')} note={t('best', { n: fmt(props.best ?? 0) })} />
      </Show>
    </Card>
  );
}

function Recent(props: { days: DaySeconds[] }) {
  const [table, setTable] = createSignal(false);
  const long = (day: string) => shortDay(day, lang, { day: 'numeric', month: 'long' });
  const days = () => props.days;
  return (
    <Part class="set-recent" icon="calendar-days" title={t('recent')} end={<Button class="set-link" kind="quiet" sfx="toggle" onClick={() => setTable(!table())}>{t(table() ? 'chart' : 'table')}</Button>}>
      <Show when={table()} fallback={
        <Columns label={t('recentLabel', { max: time(Math.max(...days().map((d) => d.seconds))) })} height={96} ticks={1} format={time} name={gameName}
          items={days().map((d, i) => ({ label: long(d.day), tick: (days().length - i) % 2 ? String(Number(d.day.slice(8))) : '', parts: [{ key: 'one', value: d.seconds }] }))} />
      }>
        <table class="set-table">
          <thead><tr><th scope="col">{t('day')}</th><th scope="col">{t('time')}</th></tr></thead>
          <tbody><For each={[...days()].reverse()}>{(d) => <tr><th scope="row">{long(d.day)}</th><td>{time(d.seconds)}</td></tr>}</For></tbody>
        </table>
      </Show>
    </Part>
  );
}

const LEVELS = ['solved', 'flawless', 'daily', 'onTime', 'built', 'shared'] as const satisfies readonly (keyof MineGame)[];
/** The levels of these games added up; only signed in does anyone know them. */
const Levels = (props: { games: MineGame[] }) => (
  <Show when={signedIn() && props.games.some((g) => LEVELS.some((k) => g[k]))}>
    <Part class="set-levels" icon="trophy" title={t('levels')}>
      <dl class="set-counts">
        <For each={LEVELS}>{(k) => <div><dt>{t(k)}</dt><dd>{fmt(props.games.reduce((s, g) => s + g[k], 0))}</dd></div>}</For>
      </dl>
    </Part>
  </Show>
);

const Note = () => (
  <p class="set-note"><Show when={!signedIn()}>{t('local', { n: KEPT_DAYS })} <Show when={signInEnabled()}>{t('localSignIn')} </Show></Show>{t('note')}</p>
);

function AllGames(props: { m: Mine; games: Game[]; over: boolean; onGame: (id: string) => void; onMore: () => void }) {
  const today = localDay(new Date());
  const since = () => shortDay(props.m.first, lang, { day: 'numeric', month: 'short', year: props.m.first.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' });
  const all = () => Math.round((Date.parse(today) - Date.parse(props.m.first)) / 86400_000) + 1;
  const rows = (): Bar[] => {
    const { own, rest, other } = barsOf(props.m.games);
    return [
      ...own.map((g): Bar => {
        const game = props.games.find((x) => x.id === g.id);
        return { key: g.id, label: game ? gameTitle(game) : gameName(g.id), icon: game?.icon, value: g.seconds, onClick: game && (() => props.onGame(g.id)) };
      }),
      ...(rest ? [{ key: 'late', label: t('moreGames', { n: fmt(rest.count) }), value: rest.seconds, sfx: 'open', onClick: props.onMore }] : []),
      ...(other > 0 ? [{ key: 'other', label: gameName('other'), value: other }] : []),
    ];
  };
  return (
    <Show when={props.m.seconds > 0} fallback={<StateCard mood="happy" title={t('empty')} text={t('emptyText')} action={props.over ? undefined : { name: t('play'), icon: 'play', href: '/' }} />}>
      <Sides mixed
        left={<>
          <Totals seconds={props.m.seconds} secondsNote={props.m.first ? t('since', { date: since() }) : undefined}
            days={props.m.days} daysNote={props.m.first ? t('ofDays', { n: fmt(all()) }) : undefined} streak={props.m.streak} best={props.m.bestStreak} />
          <Recent days={props.m.recent} />
          <Note />
        </>}
        right={<>
          <Part class="set-per" icon="clock" title={t('perGame')}><Bars format={about} rows={rows()} /></Part>
          <Levels games={props.m.games.filter((g) => g.id !== 'other')} />
        </>} />
    </Show>
  );
}

function OneGame(props: { m: Mine; game: Game; over: boolean }) {
  const g = () => props.m.games.find((x) => x.id === props.game.id);
  // at least 1 %: a game that was played is never "0 %"
  const share = (s: number) => Math.max(0.01, s / props.m.seconds).toLocaleString(lang, { style: 'percent' });
  return (
    <Show when={g()?.seconds ? g() : undefined}
      fallback={<StateCard mood="happy" title={t('empty')} text={t('emptyText')} action={props.over ? undefined : { name: t('play'), icon: 'play', href: props.game.path }} />}>
      {(v) => (
        <Sides mixed
          left={<>
            <Totals seconds={v().seconds} secondsNote={t('ofAll', { p: share(v().seconds) })} days={v().days} daysNote={t('ofPlayed', { n: fmt(props.m.days) })}
              streak={v().streak} best={v().bestStreak} />
            <Show when={v().recent}>{(days) => <Recent days={days()} />}</Show>
            <Note />
          </>}
          right={<Levels games={[v()]} />} />
      )}
    </Show>
  );
}

/** The picker and, below it, what it chose. `game`: from the address, which may name one that does not exist. */
function Numbers(props: { m: Mine; games: Game[]; game: string; onGame: (id: string) => void; over: boolean }) {
  let top!: HTMLDivElement;
  const [picking, setPicking] = createSignal(false);
  const chosen = () => props.games.find((g) => g.id === props.game);
  const value = (seconds: number | undefined) => (seconds ? about(seconds) : undefined);
  const choices = () => props.games.map((g) => ({ id: g.id, name: gameTitle(g), icon: g.icon ?? 'gamepad-2', value: value(props.m.games.find((x) => x.id === g.id)?.seconds) }));
  /** From a bar: the page starts at the top, as after the picker. */
  const show = (id: string) => {
    const page = top.closest('.ui-page-over') ?? window;
    props.onGame(id);
    page.scrollTo(0, 0);
  };
  return (
    <>
      <div class="set-game" ref={top}>
        <GamePicker label={t('chooseGame')} all={{ id: '', name: t('allGames'), icon: 'layout-grid', value: value(props.m.seconds) }} games={choices()}
          value={chosen()?.id ?? ''} onChange={props.onGame} open={picking()} onOpen={setPicking} />
      </div>
      <Show when={chosen()} keyed fallback={<AllGames m={props.m} games={props.games} over={props.over} onGame={show} onMore={() => setPicking(true)} />}>
        {(game) => <OneGame m={props.m} game={game} over={props.over} />}
      </Show>
    </>
  );
}

const Shape = (props: { height: number }): JSX.Element => <Card class="set-card"><Skeleton height={props.height} /></Card>;

/** `over`: over a level, where nothing leads away from it. `game`: whose numbers, '' for all games. */
export function StatsTab(props: { over: boolean; game: string; onGame: (id: string) => void }) {
  const cameFrom = useCameFrom();
  const [account, { refetch }] = createResource(() => signedIn() || null, accountStats);
  const [games] = createResource(loadGames, { initialValue: [] });
  const here = createMemo(() => (signedIn() ? null : localStats()));
  const failed = () => signedIn() && !!account.error;
  const mine = () => (games.loading ? undefined : here() ?? (account.error ? undefined : account()));
  return (
    <>
      <Show when={failed()}><OfflineLine text={t('statsFailed')} onRetry={() => void refetch()} /></Show>
      <Loading when={!failed() && !mine()} label={t('loading')} shapes={<Sides left={<><Shape height={74} /><Shape height={150} /></>} right={<><Shape height={120} /><Shape height={210} /></>} />}>
        <Show when={mine()}>{(m) => <Numbers m={m()} games={games()} game={props.game} onGame={props.onGame} over={props.over} />}</Show>
      </Loading>
      <Show when={isAdmin() && !props.over}><div class="set-admin"><Button href="/admin/stats" state={cameFrom()} icon="shield-check">{t('adminStats')}</Button></div></Show>
    </>
  );
}
