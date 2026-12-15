// The holiday extras on the Levels tab: the holiday levels (Master levels from the server, on top while their holiday
// is on, earlier ones at the bottom), the Easter egg hunt (Easter week) and "Your year" (27 December to 7 January).
import { A } from '@solidjs/router';
import { createMemo, For, onMount, Show } from 'solid-js';
import { HOLIDAY_ICON, now } from '../../shared/holiday';
import { Icon } from '../../shared/Icon';
import { levelPicture } from '../editor/pictures';
import { lang, t, tr } from '../i18n';
import { Badges, Pips, Stars, TipMark } from '../Stars';
import { localToday } from '../state/daily';
import { holidaySetOn, holidaySets, refreshHolidays, type HolidayLevel, type HolidaySet } from '../state/holiday-levels';
import { save } from '../state/save';
import { eggCount, eggs, huntYear } from '../state/eggs';
import { bestDay, reviewYear, years } from '../state/year';

const setName = (s: HolidaySet) => `${tr('holiday.', s.holiday)} ${s.year}`;

function HolidayTile(props: { level: HolidayLevel }) {
  const l = () => props.level;
  return (
    <A class="hl-tile" classList={{ done: save.isDone(l()) }} href={`/sokoban/holiday/${l().id}`} data-tier={l().tier}
      aria-label={t('holidayLevel', { n: l().n })}>
      <img src={levelPicture(l().rows, 160, 120)} alt="" draggable={false} />
      <span class="hl-n">{l().n}</span>
      <span class="hl-state">
        <Show when={save.isDone(l())} fallback={<span class="chip" data-tier={l().tier}>{tr('label.', l().label)} <span class="pips"><Pips tier={l().tier} /></span></span>}>
          <span class="stars small"><Stars n={save.starsOf(l())} assisted={save.assisted(l().id)} /></span>
          <Badges flawless={save.flawless(l().id)} optimal={save.optimal(l().id)} />
          <Show when={save.assisted(l().id)}><TipMark /></Show>
        </Show>
      </span>
    </A>
  );
}

const solved = (s: HolidaySet) => s.levels.filter((l) => save.isDone(l)).length;

/** The levels of the holiday that is on, on top of the Levels tab. */
export function HolidayLevels() {
  onMount(() => void refreshHolidays());
  const set = createMemo(() => holidaySetOn(localToday(now())));
  return (
    <Show when={set()}>
      {(s) => (
        <section class="holiday-levels" data-holiday={s().holiday} aria-labelledby="hl-title">
          <div class="hl-head">
            <h2 id="hl-title"><span aria-hidden="true">{HOLIDAY_ICON[s().holiday]}</span> {t('holidayLevels', { name: setName(s()) })}</h2>
            <span class="muted small">{t('holidaySolved', { n: solved(s()), total: s().levels.length })}</span>
          </div>
          <p class="muted small">{t('holidayLevelsText')}</p>
          <div class="hl-tiles"><For each={s().levels}>{(l) => <HolidayTile level={l} />}</For></div>
        </section>
      )}
    </Show>
  );
}

/** The holiday levels of the holidays that are over, at the bottom of the Levels tab: they can still be played. */
export function HolidayArchive() {
  const past = createMemo(() => { const today = localToday(now()); return holidaySets().filter((s) => s.to < today); });
  return (
    <Show when={past().length}>
      <details class="holiday-archive">
        <summary><h2>{t('holidayArchive')}</h2><span class="muted small">{t('holidayArchiveText')}</span></summary>
        <For each={past()}>
          {(s) => (
            <div class="ha-set">
              <h3><span aria-hidden="true">{HOLIDAY_ICON[s.holiday]}</span> {setName(s)} <span class="muted small">{t('holidaySolved', { n: solved(s), total: s.levels.length })}</span></h3>
              <div class="hl-tiles"><For each={s.levels}>{(l) => <HolidayTile level={l} />}</For></div>
            </div>
          )}
        </For>
      </details>
    </Show>
  );
}

export function EggHunt(props: { levels: { id: string; rows: string[] }[] }) {
  const total = createMemo(() => (huntYear() != null && props.levels.length ? eggCount(props.levels, huntYear()!) : 0));
  return (
    <Show when={huntYear() != null && total() > 0}>
      <section class="egg-hunt" aria-labelledby="egg-title">
        <div class="egg-icon" aria-hidden="true">🥚</div>
        <div>
          <h2 id="egg-title">{t('eggHunt')}</h2>
          <p><b>{t('eggProgress', { found: eggs.found(huntYear()!).length, total: total() })}</b></p>
          <p class="muted small">{t('eggHuntText')}</p>
        </div>
      </section>
    </Show>
  );
}

export function YearReview() {
  const year = () => reviewYear(now());
  const log = () => (year() != null ? years.of(year()!) : null);
  const date = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'long' });
  return (
    <Show when={log()}>
      {(l) => (
        <section class="year-review" aria-labelledby="year-title">
          <h2 id="year-title"><Icon name="party-popper" /> <span>{t('yearTitle', { year: year() })}</span></h2>
          <div class="year-stats">
            <div><b>{l().wins}</b><span>{t('yearWins')}</span></div>
            <div><b>{l().levels.length}</b><span>{t('yearLevels')}</span></div>
            <div><b>{l().moves.toLocaleString(lang)}</b><span>{t('yearMoves')}</span></div>
            <div><b>{l().threeStars}</b><span>{t('yearThree')}</span></div>
            <div><b>{l().flawless}</b><span>{t('yearFlawless')}</span></div>
          </div>
          <Show when={bestDay(l())}>{(b) => <p>{t('yearBestDay', { date: date(b()[0]), n: b()[1] })}</p>}</Show>
          <Show when={!l().since.endsWith('-01-01')}><p class="muted small">{t('yearSince', { date: date(l().since) })}</p></Show>
        </section>
      )}
    </Show>
  );
}
