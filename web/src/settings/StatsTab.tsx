// The player's own statistics: time played, days, the time per game, the last two weeks and the levels solved.
import { createMemo, createResource, createSignal, For, Show, type JSX } from 'solid-js';
import { isAdmin, signedIn, signInEnabled } from '../shared/account';
import { useCameFrom } from '../shared/back';
import { KEPT_DAYS, localDay } from '../shared/playtime';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { FixedValue } from '../shared/ui/FixedValue';
import { Loading, Skeleton } from '../shared/ui/Loading';
import { OfflineLine, StateCard } from '../shared/ui/StateCard';
import { Bars, Columns } from '../stats/charts';
import { duration, shortDay } from '../stats/format';
import { accountStats, gameName, localStats, type Mine, type MineGame } from '../stats/mine';
import { Part, Sides } from './parts';
import { lang, t } from './strings';

const fmt = (n: number) => n.toLocaleString(lang);
const time = (s: number) => duration(s, lang, true);
/** Beside a bar, which needs the room: whole hours from three on. */
const about = (s: number) => (s < 3 * 3600 ? time(s) : `${fmt(Math.round(s / 3600))} h`);

const Total = (props: { value: string; name: string; note?: string }) => (
  <div><FixedValue value={props.value} usual="41 h" /><strong>{props.name}</strong><Show when={props.note}><span>{props.note}</span></Show></div>
);

function Totals(props: { m: Mine }) {
  const today = localDay(new Date());
  const since = () => shortDay(props.m.first, lang, { day: 'numeric', month: 'short', year: props.m.first.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' });
  const all = () => Math.round((Date.parse(today) - Date.parse(props.m.first)) / 86400_000) + 1;
  return (
    <Card class="set-card set-totals">
      <Total value={time(props.m.seconds)} name={t('total')} note={props.m.first ? t('since', { date: since() }) : undefined} />
      <Total value={fmt(props.m.days)} name={t(props.m.days === 1 ? 'playedDay' : 'days')} note={props.m.first ? t('ofDays', { n: fmt(all()) }) : undefined} />
      <Total value={props.m.streak === 1 ? t('day1') : t('dayN', { n: fmt(props.m.streak) })} name={t('inARow')} note={t('best', { n: fmt(props.m.bestStreak) })} />
    </Card>
  );
}

function Recent(props: { m: Mine }) {
  const [table, setTable] = createSignal(false);
  const long = (day: string) => shortDay(day, lang, { day: 'numeric', month: 'long' });
  const days = () => props.m.recent;
  return (
    <Part icon="calendar-days" title={t('recent')} end={<Button class="set-link" kind="quiet" sfx="toggle" onClick={() => setTable(!table())}>{t(table() ? 'chart' : 'table')}</Button>}>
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
const Levels = (props: { games: MineGame[] }) => (
  <Part icon="trophy" title={t('levels')}>
    <div class="set-wide">
      <table class="set-table">
        <thead><tr><td /><For each={props.games}>{(g) => <th scope="col">{gameName(g.id)}</th>}</For></tr></thead>
        <tbody><For each={LEVELS}>{(k) => <tr><th scope="row">{t(k)}</th><For each={props.games}>{(g) => <td>{fmt(g[k])}</td>}</For></tr>}</For></tbody>
      </table>
    </div>
  </Part>
);

function Numbers(props: { m: Mine; over: boolean }) {
  const games = () => props.m.games.filter((g) => g.id !== 'other');
  return (
    <Show when={props.m.seconds > 0} fallback={<StateCard mood="happy" title={t('empty')} text={t('emptyText')} action={props.over ? undefined : { name: t('play'), icon: 'play', href: '/' }} />}>
      <Sides mixed
        left={<>
          <Totals m={props.m} />
          <Recent m={props.m} />
          <p class="set-note"><Show when={!signedIn()}>{t('local', { n: KEPT_DAYS })} <Show when={signInEnabled()}>{t('localSignIn')} </Show></Show>{t('note')}</p>
        </>}
        right={<>
          <Part icon="clock" title={t('perGame')}><Bars format={about} rows={props.m.games.filter((g) => g.seconds > 0).map((g) => ({ key: g.id, label: gameName(g.id), value: g.seconds }))} /></Part>
          <Show when={signedIn() && games().some((g) => g.solved || g.daily || g.built)}><Levels games={games()} /></Show>
        </>} />
    </Show>
  );
}

const Shape = (props: { height: number }): JSX.Element => <Card class="set-card"><Skeleton height={props.height} /></Card>;

/** `over`: over a level, where nothing leads away from it. */
export function StatsTab(props: { over: boolean }) {
  const cameFrom = useCameFrom();
  const [account, { refetch }] = createResource(() => signedIn() || null, accountStats);
  const here = createMemo(() => (signedIn() ? null : localStats()));
  const failed = () => signedIn() && !!account.error;
  const mine = () => here() ?? (account.error ? undefined : account());
  return (
    <>
      <Show when={failed()}><OfflineLine text={t('statsFailed')} onRetry={() => void refetch()} /></Show>
      <Loading when={!failed() && !mine()} label={t('loading')} shapes={<Sides left={<><Shape height={74} /><Shape height={150} /></>} right={<><Shape height={120} /><Shape height={210} /></>} />}>
        <Show when={mine()}>{(m) => <Numbers m={m()} over={props.over} />}</Show>
      </Loading>
      <Show when={isAdmin() && !props.over}><div class="set-admin"><Button href="/admin/stats" state={cameFrom()} icon="shield-check">{t('adminStats')}</Button></div></Show>
    </>
  );
}
