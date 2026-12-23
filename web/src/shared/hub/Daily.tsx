// The daily challenges, the same for every game (docs/game-frame.md): today's level and who else plays it, then one week
// at a time, drawn by the game. Coming back from one of its levels shows the same week; anything else (another tab, a
// reload) shows this week, so an old one never lingers.
import { createEffect, createMemo, createSignal, on, onCleanup, onMount, Show, untrack, type JSX } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import { formatDate } from '../../crates/dates';
import { calm } from '../motion';
import { previousPage } from '../page';
import type { Result } from '../play/Others';
import type { ListState } from '../server-list';
import { layout } from '../layout';
import { Loading, Skeleton } from '../ui/Loading';
import { Badges, Stars } from '../ui/Signs';
import { OfflineLine, StateCard } from '../ui/StateCard';
import type { AnyLevel, Hub, HubView, View } from './game';
import type { Day } from './Day';
import { LevelCard } from './LevelCard';
import { PlayersCard, usePlayers } from './Players';
import { WeekPicker } from './WeekPicker';
import { t } from './daily-strings';
import './daily.css';

export type DailyWeek = { monday: string; theme: string | null; days: { date: string; level: AnyLevel | null }[] };
export type DailyGame = {
  /** today's date, followed when it changes */
  today: () => string;
  state: () => ListState;
  refresh: () => unknown;
  /** newest first; a week without a level has no theme */
  weeks: (today: string) => DailyWeek[];
  /** the days in a row solved on their day */
  streak: (today: string) => number;
  onTime: (l: AnyLevel) => boolean;
  /** what a week is about, in words and as small pictures ('' where nothing can be drawn) */
  theme: (theme: string) => { text: string; pictures: string[] };
  /** how the challenges work, in two or three sentences */
  intro: string;
  /** the seven days */
  week: (props: { days: Day[] }) => JSX.Element;
  /** the address of the players of a date */
  players: (date: string) => string;
  /** what counts, in words: short for the card, `long` in the list of all */
  result: (r: Result, long: boolean) => string;
  /** the sound of a day that turns solved */
  solved: () => void;
};

/** By game: the week a level was opened from. */
const opened = new Map<string, string>();

const seenKey = (id: string) => `games.${id}.daily.seen`;
function readSeen(id: string): Set<string> | null {
  try { const s = JSON.parse(localStorage.getItem(seenKey(id))!); return Array.isArray(s) ? new Set(s) : null; } catch { return null; }
}

export const dailyView = (name: string, make: () => DailyGame): HubView => ({ id: 'daily', name, make: (hub) => untrack(() => create(hub, make())) });

function create(hub: Hub, g: DailyGame): View {
  const { game } = hub, back = previousPage() === 'game', href = (date: string) => `${game.path}/daily/${date}`;
  const weeks = createMemo(() => g.weeks(g.today()).filter((w) => w.theme !== null));
  const todays = createMemo(() => weeks()[0]?.days.find((d) => d.date === g.today())?.level ?? null);
  const streak = () => g.streak(g.today());

  // what is shown stays while the server is asked again
  const offline = createMemo<boolean>((was) => (g.state() === 'offline' ? true : g.state() === 'loading' ? was : false), false);
  const making = createMemo<boolean>((was) => !todays() && (g.state() === 'ok' ? true : g.state() === 'loading' ? was : false), false);
  const refresh = () => void g.refresh();
  onMount(refresh);
  createEffect(on(g.today, refresh, { defer: true })); // midnight
  addEventListener('online', refresh);
  onCleanup(() => removeEventListener('online', refresh));

  const [chosen, setChosen] = createSignal(back ? opened.get(game.id) ?? null : null);
  opened.delete(game.id);
  const week = () => weeks().find((w) => w.monday === chosen()) ?? weeks()[0] ?? null;
  const leave = (e: MouseEvent) => {
    if ((e.target as Element | null)?.closest?.(`a[href^="${href('')}"]`) && week()) opened.set(game.id, week()!.monday);
  };
  addEventListener('click', leave, true);
  onCleanup(() => removeEventListener('click', leave, true));

  // a day solved since the challenges were last shown turns solved before the player's eyes, once
  const solvedIds = createMemo(() => weeks().flatMap((w) => w.days).filter((d) => d.level && game.done(d.level)).map((d) => d.level.id as string));
  const seen = readSeen(game.id);
  const [fresh, setFresh] = createSignal(new Set(back && seen && !calm() ? solvedIds().filter((id) => !seen.has(id)) : []));
  createEffect(() => { if (weeks().length) try { localStorage.setItem(seenKey(game.id), JSON.stringify(solvedIds())); } catch { /* storage unavailable */ } });
  onMount(() => {
    if (!week()?.days.some((d) => d.level && fresh().has(d.level.id))) return;
    g.solved();
    // the week may lie further down than where the page was left: it is brought into view at once, only as far as needed, and the focus stays
    hub.settled?.(() => {
      const day = document.querySelector('.ui-daily [data-fresh]');
      for (const el of [day?.closest('.ui-daily-days'), day]) el?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
    });
  });

  const days = createMemo((): Day[] => (week()?.days ?? []).map(({ date, level }, index) => {
    const today = g.today(), base = { date, index, today: date === today, badges: game.badges };
    if (date > today) return { ...base, state: 'locked' };
    if (!level) return { ...base, state: 'none' };
    const done = game.done(level);
    return { ...base, state: done ? 'solved' : 'open', href: href(date), tier: game.tier(level), result: game.result(level), late: done && !g.onTime(level), fresh: fresh().has(level.id) };
  }));
  const choices = createMemo(() => weeks().map((w) => {
    const solved = w.days.filter((d) => d.level && game.done(d.level));
    return { monday: w.monday, solved: solved.length, onTime: solved.filter((d) => g.onTime(d.level)).length };
  }));
  const players = usePlayers(() => (todays() ? g.players(g.today()) : null));
  const retry = () => { refresh(); players.load(); };
  const wide = () => layout() === 'tablet-side' || layout() === 'desktop';

  const Today = () => (
    <>
      <Show when={offline() && weeks().length}><div class="ui-daily-line"><OfflineLine text={t('offline')} onRetry={retry} /></div></Show>
      <Show when={todays()} fallback={
        <Show when={making()} fallback={
          <Show when={!offline()}><Loading when label={t('loading')} shapes={<Skeleton height={wide() ? 226 : 168} />}>{null}</Loading></Show>
        }>
          <div class="ui-daily-line"><StateCard mood="looking" title={t('makingTitle')} text={t(weeks().length ? 'makingText' : 'makingFirst')} action={{ name: t('look'), icon: 'rotate-ccw', kind: 'raised', onClick: refresh }} /></div>
        </Show>
      }>
        {(l) => (
          <>
            <LevelCard href={href(l().date)} kicker={t('today', { day: formatDate(l().date, { weekday: 'long' }) })} title={formatDate(l().date, { day: 'numeric', month: 'long' })}
              tier={game.tier(l())} picture={game.picture(l())} play={game.done(l()) ? t('again') : undefined}>
              <Show when={game.result(l())}>{(r) => (
                <span class="ui-next-result"><Stars n={r().stars} tip={r().tip} size={18} /><Badges first={r().first ? game.badges.first : undefined} second={r().second ? game.badges.second : undefined} size={20} /></span>
              )}</Show>
            </LevelCard>
            <PlayersCard players={players} words={{ result: g.result, badges: game.badges }} solved={game.done(l())} days={streak()} offline={offline()} onRetry={retry} />
          </>
        )}
      </Show>
    </>
  );
  const Weeks = () => (
    <Show when={week()} fallback={
      <Show when={offline()} fallback={
        <Loading when={!making()} label={t('loading')} shapes={<div class="ui-daily-shapes"><Skeleton height={46} round /><Skeleton height={wide() ? 380 : 260} /></div>}>{null}</Loading>
      }>
        <StateCard mood="shocked" failed title={t('noneTitle')} text={t('noneText')} action={{ name: t('retry'), icon: 'rotate-ccw', onClick: refresh }} />
      </Show>
    }>
      {(w) => {
        const theme = createMemo(() => g.theme(w().theme!));
        return (
          <div class="ui-daily-week">
            <WeekPicker weeks={choices()} value={w().monday} year={g.today().slice(0, 4)} onPick={(monday) => { setFresh(new Set<string>()); setChosen(monday); }} />
            <Show when={theme().text}>
              <p class="ui-daily-theme">{theme().pictures.filter(Boolean).map((src) => <img src={src} alt="" draggable={false} />)}<span>{theme().text}</span></p>
            </Show>
            <div class="ui-daily-days"><Dynamic component={g.week} days={days()} /></div>
            <p class="ui-daily-intro">{g.intro}</p>
          </div>
        );
      }}
    </Show>
  );
  return { aside: () => <Today />, main: () => <div class="ui-daily"><Weeks /></div> };
}
