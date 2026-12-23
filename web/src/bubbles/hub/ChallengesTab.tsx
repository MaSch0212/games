// The "Challenges" tab, like Crates': a switch between the daily challenges and the holiday levels (#daily,
// #holidays, so coming back from a level shows the same one), and Bubbles' own Rush (#rush).
//
// Daily: today's challenge on top, then one week at a time as a string of seven bubbles, Monday to Sunday, growing with
// the difficulty (Medium on Monday to Master on Sunday). A bubble fills with colour once its level is won and tells
// whether it was won on the day; days to come are empty glass. The week's special bubble names its theme.
// Holidays: the holiday that is on (its board, also on top of the Levels tab), then those that are over, one at a time.
import { A, useNavigate } from '@solidjs/router';
import { createMemo, createSignal, For, Match, onMount, Show, Switch } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { now } from '../../shared/holiday';
import { previousPage } from '../../shared/page';
import { HOLIDAY_LEVELS } from '../../crates/core/holidays.js';
import { formatDate } from '../../crates/dates';
import { levelPicture } from '../game/level-picture';
import { t, tr } from '../i18n';
import { Badges, Pips, Stars } from '../Stars';
import { dailyState, localToday, refreshDaily, streak, todaysDaily, weeks, type BubbleDaily, type Week } from '../state/daily';
import { holidaySetOn, pastHolidaySets, refreshHolidays, type BubbleHolidaySet } from '../state/holiday-levels';
import { save } from '../state/save';
import { ArcadeTab } from './ArcadeTab';
import { HolidayLevels, PastHolidayBoard } from './HolidayBoard';

export type ChallengesView = 'daily' | 'holidays' | 'rush';

export function ChallengesTab(props: { view: ChallengesView }) {
  const navigate = useNavigate();
  const views: { id: ChallengesView; label: string }[] = [{ id: 'daily', label: 'tabDaily' }, { id: 'holidays', label: 'viewHolidays' }, { id: 'rush', label: 'tabRush' }];
  return (
    <>
      <div class="view-switch">
        <For each={views}>
          {(v) => (
            <button type="button" aria-pressed={props.view === v.id ? 'true' : 'false'}
              onClick={() => navigate(`/bubbles#${v.id}`, { replace: true, scroll: false })}>{t(v.label)}</button>
          )}
        </For>
      </div>
      <Switch fallback={<DailyTab />}>
        <Match when={props.view === 'holidays'}><HolidaysTab /></Match>
        <Match when={props.view === 'rush'}><ArcadeTab mode="rush" /></Match>
      </Switch>
    </>
  );
}

/** A week's theme in words: the special bubble, or plain bubbles. */
const themeName = (theme: string) => (theme === 'plain' ? t('theme.plain') : t(`feat.${theme}.title`));

/** The result of a challenge: stars, badges and whether it was won on the day. */
function DailyResult(props: { level: BubbleDaily }) {
  return (
    <Show when={save.isDone(props.level)}>
      <span class="result-stars">
        <span class="stars small"><Stars n={save.starsOf(props.level)} /></span>
        <Badges flawless={save.flawless(props.level.id)} optimal={save.optimal(props.level.id)} />
      </span>
      <Show when={save.onTime(props.level.id)} fallback={<Icon name="clock" class="i day-late" label={t('late')} />}>
        <Icon name="circle-check" class="i day-on-time" label={t('onTime')} />
      </Show>
    </Show>
  );
}

/** The week shown when a day of it was opened: shown again on coming back from that level, then dropped. */
let opened: string | null = null;

/** One day of the week: a bubble, bigger the later in the week (the harder its level). */
function DayBubble(props: { date: string; level: BubbleDaily | null; index: number; today: string }) {
  const future = () => props.date > props.today;
  const won = () => !!props.level && save.isDone(props.level);
  const label = () => {
    const day = formatDate(props.date, { weekday: 'long', day: 'numeric', month: 'long' });
    const state = future() ? t('dayLocked', { date: day }) : !props.level ? t('dayMissing')
      : !won() ? t('dayOpen') : save.onTime(props.level.id) ? t('onTime') : t('late');
    return props.level && !future() ? `${day} · ${tr('label.', props.level.label)}: ${state}` : `${day}: ${state}`;
  };
  const body = () => (
    <>
      <span class="bday-ball">
        <span class="bday-name">{formatDate(props.date, { weekday: 'short' })}</span>
        <b class="bday-num">{formatDate(props.date, { day: 'numeric' })}</b>
        <Show when={future()}><Icon name="lock" class="i bday-lock" /></Show>
      </span>
      <span class="bday-state">
        <Show when={props.level && !future()} fallback={<span class="bday-dash">{future() ? '' : '–'}</span>}>
          <Show when={won()} fallback={<span class="pips" aria-hidden="true"><Pips tier={props.level!.tier} /></span>}>
            <DailyResult level={props.level!} />
          </Show>
        </Show>
      </span>
    </>
  );
  const cls = () => ({ bday: true, won: won(), today: props.date === props.today, locked: future(), missing: !props.level && !future() });
  const style = { '--s': String(0.72 + props.index * 0.047) };
  return (
    <Show when={props.level && !future()} fallback={<div classList={cls()} style={style} title={label()} aria-label={label()} role="img">{body()}</div>}>
      <A classList={cls()} style={style} href={`/bubbles/daily/${props.date}`} title={label()} aria-label={label()} data-tier={props.level!.tier}>{body()}</A>
    </Show>
  );
}

export function DailyTab() {
  onMount(() => void refreshDaily());
  const today = localToday(now());
  const todays = () => todaysDaily(today);
  const all = createMemo(() => weeks(today));
  /** The weeks with levels, newest first: the ones to pick from. */
  const played = createMemo(() => all().filter((w) => w.theme));
  const [chosen, setChosen] = createSignal(previousPage() === 'game' ? opened : null);
  opened = null;
  const week = () => played().find((w) => w.monday === chosen()) ?? played()[0] ?? null;
  const weekName = (w: Week) =>
    `${formatDate(w.monday, { day: 'numeric', month: 'short' })} – ${formatDate(w.days[6].date, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const won = (w: Week) => w.days.filter((d) => d.level && save.isDone(d.level)).length;
  const weekOption = (w: Week) => `${weekName(w)} · ${won(w) === 7 ? '✓' : t('weekProgress', { n: won(w) })}`;
  const days = () => streak(save.onTime, today);

  return (
    <>
      <p class="muted center">{t('dailyIntro')}</p>

      <div class="daily-today">
        <Show when={todays()} fallback={
          <p class="muted center">{dailyState() === 'loading' || dailyState() === 'idle' ? t('dailyLoading') : dailyState() === 'offline' ? t('dailyOffline') : t('dailyPreparing')}</p>
        }>
          {(l) => (
            <A class="daily-card" href={`/bubbles/daily/${l().date}`} data-tier={l().tier}>
              <img class="daily-card-pic bubbles-pic" src={levelPicture(l(), 220)} alt="" draggable={false} />
              <div class="daily-card-body">
                <div class="daily-card-title"><Icon name="calendar-days" /> {t('dailyToday')} · {formatDate(l().date, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
                <div class="daily-card-row">
                  <div class="daily-card-info">
                    <span class="chip" data-tier={l().tier}>{tr('label.', l().label)} <span class="pips"><Pips tier={l().tier} /></span></span>
                    <span class="muted small">{t('weekTheme', { theme: themeName(l().theme) })}</span>
                    <span class="daily-card-result"><DailyResult level={l()} /></span>
                  </div>
                  <span class="button primary daily-play"><Icon name="play" /> {t('play')}</span>
                </div>
              </div>
            </A>
          )}
        </Show>
        <p class="daily-streak" classList={{ on: days() > 0 }}>
          <Icon name="flame" /> {days() === 0 ? t('streakNone') : days() === 1 ? t('streak1') : t('streak', { n: days() })}
        </p>
      </div>

      <Show when={dailyState() === 'offline' && todays()}><p class="muted center small">{t('dailyOffline')}</p></Show>
      <Show when={!played().length}><p class="muted center">{dailyState() === 'ok' ? t('dailyNone') : ''}</p></Show>

      <Show when={week()}>
        {(w) => {
          const perfect = () => w().days.every((d) => d.level && save.onTime(d.level.id));
          const at = () => played().indexOf(w());
          return (
            <section class="week" aria-label={weekName(w())}
              onClick={(e) => { if ((e.target as Element).closest('a.bday')) opened = w().monday; }}>
              <nav class="week-nav" aria-label={t('weekPick')}>
                <button type="button" class="week-step" aria-label={t('weekOlder')} title={t('weekOlder')} disabled={at() >= played().length - 1}
                  onClick={() => setChosen(played()[at() + 1].monday)}><Icon name="chevron-left" /></button>
                <select aria-label={t('weekPick')} onChange={(e) => setChosen(e.currentTarget.value)}>
                  <For each={played()}>{(x) => <option value={x.monday} selected={x === w()}>{weekOption(x)}</option>}</For>
                </select>
                <button type="button" class="week-step" aria-label={t('weekNewer')} title={t('weekNewer')} disabled={at() <= 0}
                  onClick={() => setChosen(played()[at() - 1].monday)}><Icon name="chevron-right" /></button>
              </nav>
              <h2 class="week-head">
                <span class="chip">{t('weekTheme', { theme: themeName(w().theme!) })}</span>
                <span class="week-progress" classList={{ done: won(w()) === 7 }}>
                  <Show when={won(w()) === 7} fallback={t('weekProgress', { n: won(w()) })}>
                    <Icon name={perfect() ? 'crown' : 'trophy'} /> {perfect() ? t('weekPerfect') : t('weekDone')}
                  </Show>
                </span>
              </h2>
              <div class="bweek">
                <For each={w().days}>{(d, i) => <DayBubble date={d.date} level={d.level} index={i()} today={today} />}</For>
              </div>
            </section>
          );
        }}
      </Show>
    </>
  );
}

/** The holiday that is on (its board, also on top of the Levels tab), then the holidays that are over. */
export function HolidaysTab() {
  onMount(() => void refreshHolidays());
  const today = localToday(now());
  const any = () => !!holidaySetOn(today) || pastHolidaySets(today).length > 0;
  return (
    <>
      <p class="muted small">{t('holidaysIntro')}</p>
      <Show when={any()} fallback={<p class="muted center">{t('holidaysNone')}</p>}>
        <HolidayLevels />
        <PastHolidays today={today} />
      </Show>
    </>
  );
}

const PICKED_HOLIDAY = 'bubbles.holidays.picked';
const setKey = (s: BubbleHolidaySet) => `${s.holiday}-${s.year}`;

/** The levels of the holidays that are over, one holiday at a time, picked from a list (the newest first). */
function PastHolidays(props: { today: string }) {
  const sets = createMemo(() => pastHolidaySets(props.today));
  const [chosen, setChosen] = createSignal((() => { try { return sessionStorage.getItem(PICKED_HOLIDAY); } catch { return null; } })());
  const set = () => sets().find((s) => setKey(s) === chosen()) ?? sets()[0] ?? null;
  function pick(key: string) {
    setChosen(key);
    try { sessionStorage.setItem(PICKED_HOLIDAY, key); } catch { /* storage unavailable */ }
  }
  const option = (s: BubbleHolidaySet) => `${t('holiday.' + s.holiday)} ${s.year} · ${t('holidaySolved', { n: s.levels.filter((l) => save.isDone(l)).length, total: (HOLIDAY_LEVELS as Record<string, number>)[s.holiday] })}`;
  return (
    <Show when={set()}>
      {(s) => (
        <div class="daily-holidays">
          <h2>{t('holidayArchive')}</h2>
          <select aria-label={t('holidayPick')} onChange={(e) => pick(e.currentTarget.value)}>
            <For each={sets()}>{(x) => <option value={setKey(x)} selected={x === s()}>{option(x)}</option>}</For>
          </select>
          <PastHolidayBoard set={s()} today={props.today} />
        </div>
      )}
    </Show>
  );
}
