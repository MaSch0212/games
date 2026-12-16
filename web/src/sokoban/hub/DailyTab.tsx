// The "Daily" tab: today's challenge on top, then one week at a time as a floor plan of seven rooms, one per day, that
// light up when solved. Each room tells whether its level was solved on the day or later; days to come stay locked.
// Players pick the week with the arrows or from the list of all weeks. Coming back from a level of that week shows it
// again; anything else (another tab, a reload, another page) shows this week, so an old week never lingers.
import { A } from '@solidjs/router';
import { createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import { Icon } from '../../shared/Icon';
import { previousPage } from '../../shared/page';
import { levelPicture, tileSwatches } from '../editor/pictures';
import { TILES } from '../editor/tiles';
import { formatDate, formatDateRange, themeName } from '../dates';
import { t, tr } from '../i18n';
import { Badges, Pips, Stars, TipMark } from '../Stars';
import { dailyDef, dailyState, localToday, refreshDaily, streak, todaysDaily, weeks, type DailyLevel, type Week } from '../state/daily';
import { save } from '../state/save';

/** The week (its Monday) shown when a day of it was opened: shown again on coming back from that level, then dropped. */
let opened: string | null = null;

/** The result of a challenge: stars, badges, tip and whether it was solved on the day. */
export function DailyResult(props: { level: DailyLevel }) {
  const def = () => dailyDef(props.level);
  return (
    <Show when={save.isDone(def())}>
      <span class="result-stars">
        <span class="stars small"><Stars n={save.starsOf(def())} assisted={save.assisted(def().id)} /></span>
        <Badges flawless={save.flawless(def().id)} optimal={save.optimal(def().id)} />
        <Show when={save.assisted(def().id)}><TipMark /></Show>
      </span>
      <Show when={save.onTime(def().id)} fallback={<Icon name="clock" class="i day-late" label={t('late')} />}>
        <Icon name="circle-check" class="i day-on-time" label={t('onTime')} />
      </Show>
    </Show>
  );
}

/** The tile that shows each special tile of a theme (the editor draws them). */
const FEATURE_TILE: Record<string, string> = {
  color: 'A', ice: '~', arrow: '>', fence: '=', sticky: '_', tele: '1', hole: 'O', door: 'X', invdoor: 'I', alldoor: 'E', laser: 'R',
  paint: 'p', key: 'k', exit: '%', belt: 'e', deflect: '/', btele: '4', crumble: ':', latch: 'f', pull: 'm',
};

/** A week's theme as pictures of its special tiles (words wrap badly on a phone); "Classic" without any. */
function ThemeChip(props: { theme: string }) {
  const label = () => t('weekTheme', { theme: themeName(props.theme) });
  const features = () => (props.theme === 'plain' ? [] : props.theme.split('+'));
  const pictures = () => tileSwatches(TILES);
  return (
    <span class="chip theme-chip" role="img" aria-label={label()} title={label()}>
      <Show when={features().length} fallback={themeName(props.theme)}>
        <For each={features()}>
          {(f) => (
            <Show when={pictures().get(FEATURE_TILE[f])} fallback={<span>{tr('feat.', f)}</span>}>
              {(src) => <img class="theme-tile" src={src()} alt="" title={tr('feat.', f)} draggable={false} />}
            </Show>
          )}
        </For>
      </Show>
    </span>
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
  // on a phone the week picker's options are short: "Dec 14 – 20" (the year only when it is not this one), without
  // "this week" (the newest week always is)
  const phone = typeof matchMedia === 'function' ? matchMedia('(max-width: 520px)') : null;
  const [narrow, setNarrow] = createSignal(!!phone?.matches);
  const onPhone = (e: MediaQueryListEvent) => setNarrow(e.matches);
  phone?.addEventListener('change', onPhone);
  onCleanup(() => phone?.removeEventListener('change', onPhone));
  const shortName = (w: Week) => {
    const to = w.days[6].date, year = today.slice(0, 4);
    return formatDateRange(w.monday, to, { day: 'numeric', month: 'short', ...(w.monday.startsWith(year) && to.startsWith(year) ? {} : { year: 'numeric' }) });
  };
  const weekOption = (w: Week) => {
    const n = w.days.filter((d) => d.level && save.isDone(d.level)).length;
    const mark = n === 7 ? '✓' : t('weekProgress', { n });
    if (narrow()) return `${shortName(w)} · ${mark}`;
    return `${weekName(w)} · ${mark}${w.monday === all()[0]?.monday ? ` (${t('weekThis')})` : ''}`;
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
                <div class="daily-card-row">
                  <div class="daily-card-info">
                    <span class="chip" data-tier={l().tier}>{tr('label.', l().label)} <span class="pips"><Pips tier={l().tier} /></span></span>
                    {/* its room is kept while unsolved, so the card does not jump once it is solved */}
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
                <ThemeChip theme={w().theme!} />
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

    </>
  );
}
