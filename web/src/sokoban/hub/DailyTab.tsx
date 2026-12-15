// The "Daily" tab: today's challenge on top, then one week at a time as a floor plan of seven rooms, one per day, that
// light up when solved. Each room tells whether its level was solved on the day or later; days to come stay locked.
// Players pick the week with the arrows or from the list of all weeks. Coming back from a level of that week shows it
// again; anything else (another tab, a reload, another page) shows this week, so an old week never lingers. Below, the
// levels of the holidays that are over, one holiday at a time.
import { A } from '@solidjs/router';
import { createMemo, createSignal, For, onMount, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { previousPage } from '../../shared/page';
import { levelPicture } from '../editor/pictures';
import { formatDate, themeName } from '../dates';
import { t, tr } from '../i18n';
import { Badges, Pips, Stars, TipMark } from '../Stars';
import { dailyDef, dailyState, localToday, refreshDaily, streak, todaysDaily, weeks, type DailyLevel, type Week } from '../state/daily';
import { save } from '../state/save';
import { now } from '../../shared/holiday';
import { pastHolidaySets, refreshHolidays, type HolidaySet } from '../state/holiday-levels';
import { HolidayBoard } from './HolidayBoard';
import { HOLIDAY_LEVELS } from '../core/holidays.js';

/** The week (its Monday) shown when a day of it was opened: shown again on coming back from that level, then dropped. */
let opened: string | null = null;

const PICKED_HOLIDAY = 'sokoban.daily.holiday';

const setKey = (s: HolidaySet) => `${s.holiday}-${s.year}`;

/** The levels of the holidays that are over, one holiday at a time, picked from a list (the newest first). */
function PastHolidays() {
  onMount(() => void refreshHolidays());
  const today = localToday(now());
  const sets = createMemo(() => pastHolidaySets(today));
  const [chosen, setChosen] = createSignal((() => { try { return sessionStorage.getItem(PICKED_HOLIDAY); } catch { return null; } })());
  const set = () => sets().find((s) => setKey(s) === chosen()) ?? sets()[0] ?? null;
  function pick(key: string) {
    setChosen(key);
    try { sessionStorage.setItem(PICKED_HOLIDAY, key); } catch { /* storage unavailable */ }
  }
  const option = (s: HolidaySet) => `${tr('holiday.', s.holiday)} ${s.year} · ${t('holidaySolved', { n: s.levels.filter((l) => save.isDone(l)).length, total: (HOLIDAY_LEVELS as Record<string, number>)[s.holiday] })}`;
  return (
    <Show when={set()}>
      {(s) => (
        <div class="daily-holidays">
          <h2>{t('holidayArchive')}</h2>
          <p class="muted small">{t('holidayArchiveText')}</p>
          <select aria-label={t('holidayPick')} onChange={(e) => pick(e.currentTarget.value)}>
            <For each={sets()}>{(x) => <option value={setKey(x)} selected={x === s()}>{option(x)}</option>}</For>
          </select>
          <HolidayBoard set={s()} today={today} />
        </div>
      )}
    </Show>
  );
}

/** The result of a challenge: stars, badges, tip and whether it was solved on the day. */
export function DailyResult(props: { level: DailyLevel }) {
  const def = () => dailyDef(props.level);
  return (
    <Show when={save.isDone(def())}>
      <span class="stars small"><Stars n={save.starsOf(def())} assisted={save.assisted(def().id)} /></span>
      <Badges flawless={save.flawless(def().id)} optimal={save.optimal(def().id)} />
      <Show when={save.assisted(def().id)}><TipMark /></Show>
      <Show when={save.onTime(def().id)} fallback={<Icon name="clock" class="i day-late" label={t('late')} />}>
        <Icon name="circle-check" class="i day-on-time" label={t('onTime')} />
      </Show>
    </Show>
  );
}

// Which wall of a room the door to the day before is in. The plan: Monday to Thursday along the top, Friday under
// Thursday, then Saturday and the big Sunday room going back to the left.
const DOOR = ['', 'w', 'w', 'w', 'n', 'e', 'e'];

function Room(props: { date: string; level: DailyLevel | null; index: number; today: string; prevSolved: boolean }) {
  const future = () => props.date > props.today;
  const solved = () => !!props.level && save.isDone(props.level);
  const big = props.index === 6;
  const label = () => {
    const day = formatDate(props.date, { weekday: 'long', day: 'numeric', month: 'long' });
    const state = future() ? t('dayLocked', { date: day }) : !props.level ? t('dayMissing')
      : !solved() ? t('dayOpen') : save.onTime(props.level.id) ? t('onTime') : t('late');
    return props.level && !future() ? `${day} · ${tr('label.', props.level.label)}: ${state}` : `${day}: ${state}`;
  };
  const body = () => (
    <>
      <span class="room-head">
        <span class="room-day">{formatDate(props.date, { weekday: 'short' })} <b>{formatDate(props.date, { day: 'numeric' })}</b></span>
        <Show when={props.level && !future()}><span class="pips" aria-hidden="true"><Pips tier={props.level!.tier} /></span></Show>
      </span>
      <Show when={props.level && !future()} fallback={<span class="room-empty">{future() ? <Icon name="lock" /> : '–'}</span>}>
        <img class="room-pic" src={levelPicture(props.level!.rows, big ? 240 : 120, 96)} alt="" draggable={false} />
      </Show>
      <span class="room-state"><Show when={props.level && !future()}><DailyResult level={props.level!} /></Show></span>
      <Show when={DOOR[props.index]}><i class={`door ${DOOR[props.index]}`} classList={{ open: props.prevSolved }} aria-hidden="true" /></Show>
    </>
  );
  const cls = () => ({ room: true, [`d${props.index}`]: true, solved: solved(), today: props.date === props.today, locked: future(), missing: !props.level && !future() });
  return (
    <Show when={props.level && !future()} fallback={<div classList={cls()} title={label()} aria-label={label()} role="img">{body()}</div>}>
      <A classList={cls()} href={`/sokoban/daily/${props.date}`} title={label()} aria-label={label()} data-tier={props.level!.tier}>{body()}</A>
    </Show>
  );
}

export function DailyTab() {
  onMount(() => void refreshDaily());
  const today = localToday();
  const todays = () => todaysDaily(today);
  const all = createMemo(() => weeks(today));
  /** The weeks with levels, newest first: the ones to pick from. */
  const played = createMemo(() => all().filter((w) => w.theme));
  const [chosen, setChosen] = createSignal(previousPage() === 'game' ? opened : null);
  opened = null;
  const week = () => played().find((w) => w.monday === chosen()) ?? played()[0] ?? null;
  const pick = (monday: string) => setChosen(monday);
  const weekName = (w: Week) =>
    `${formatDate(w.monday, { day: 'numeric', month: 'short' })} – ${formatDate(w.days[6].date, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const weekOption = (w: Week) => {
    const n = w.days.filter((d) => d.level && save.isDone(d.level)).length;
    const mark = n === 7 ? '✓' : t('weekProgress', { n });
    return `${weekName(w)} · ${themeName(w.theme!)} · ${mark}${w.monday === all()[0]?.monday ? ` (${t('weekThis')})` : ''}`;
  };
  const days = () => streak(save.onTime, today);

  return (
    <>
      <p class="muted center">{t('dailyIntro')}</p>

      <div class="daily-today">
        <Show when={todays()} fallback={
          <p class="muted center">{dailyState() === 'loading' || dailyState() === 'idle' ? t('dailyLoading') : dailyState() === 'offline' ? t('dailyOffline') : t('dailyPreparing')}</p>
        }>
          {(l) => (
            <A class="daily-card" href={`/sokoban/daily/${l().date}`} data-tier={l().tier}>
              {/* drawn for its width on a phone (the whole card, up to about 430px); smaller elsewhere, so it stays sharp */}
              <img class="daily-card-pic" src={levelPicture(l().rows, 440, 308)} alt="" draggable={false} />
              <div class="daily-card-body">
                <div class="daily-card-title"><Icon name="calendar-days" /> {t('dailyToday')} · {formatDate(l().date, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
                <div class="ws-card-meta">
                  <span class="chip" data-tier={l().tier}>{tr('label.', l().label)} <span class="pips"><Pips tier={l().tier} /></span></span>
                  <span class="chip">{t('weekTheme', { theme: themeName(l().theme) })}</span>
                  <DailyResult level={l()} />
                </div>
                <span class="button primary daily-play"><Icon name="play" /> {t('play')}</span>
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
          const solved = () => w().days.filter((d) => d.level && save.isDone(d.level)).length;
          const perfect = () => w().days.every((d) => d.level && save.onTime(d.level.id));
          const at = () => played().indexOf(w());
          return (
            <section class="week" aria-label={weekName(w())}
              onClick={(e) => { if ((e.target as Element).closest('a.room')) opened = w().monday; }}>
              <nav class="week-nav" aria-label={t('weekPick')}>
                <button type="button" class="week-step" aria-label={t('weekOlder')} title={t('weekOlder')} disabled={at() >= played().length - 1}
                  onClick={() => pick(played()[at() + 1].monday)}><Icon name="chevron-left" /></button>
                <select aria-label={t('weekPick')} onChange={(e) => pick(e.currentTarget.value)}>
                  <For each={played()}>{(x) => <option value={x.monday} selected={x === w()}>{weekOption(x)}</option>}</For>
                </select>
                <button type="button" class="week-step" aria-label={t('weekNewer')} title={t('weekNewer')} disabled={at() <= 0}
                  onClick={() => pick(played()[at() - 1].monday)}><Icon name="chevron-right" /></button>
              </nav>
              <h2 class="week-head">
                <span class="chip">{t('weekTheme', { theme: themeName(w().theme!) })}</span>
                <span class="week-progress" classList={{ done: solved() === 7 }}>
                  <Show when={solved() === 7} fallback={t('weekProgress', { n: solved() })}>
                    <Icon name={perfect() ? 'crown' : 'trophy'} /> {perfect() ? t('weekPerfect') : t('weekDone')}
                  </Show>
                </span>
              </h2>
              <div class="week-map">
                <For each={w().days}>
                  {(d, i) => {
                    const prev = () => (i() > 0 ? w().days[i() - 1].level : null);
                    return <Room date={d.date} level={d.level} index={i()} today={today} prevSolved={!!prev() && save.isDone(prev()!)} />;
                  }}
                </For>
              </div>
            </section>
          );
        }}
      </Show>

      <PastHolidays />
    </>
  );
}
