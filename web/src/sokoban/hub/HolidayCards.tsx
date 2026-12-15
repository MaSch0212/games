// The holiday extras on the Levels tab: the holiday levels (Medium to Master, from the server; on top while their holiday
// is on; afterwards on the Daily tab), the Easter egg hunt (Easter week) and "Your year" (27 December to 7 January).
import { createMemo, onMount, Show } from 'solid-js';
import { now } from '../../shared/holiday';
import { Icon } from '../../shared/Icon';
import { lang, t } from '../i18n';
import { localToday } from '../state/daily';
import { holidaySetOn, refreshHolidays } from '../state/holiday-levels';
import { HolidayBoard } from './HolidayBoard';
import { eggCount, eggs, huntYear } from '../state/eggs';
import { bestDay, reviewYear, years } from '../state/year';

/** The levels of the holiday that is on, on top of the Levels tab (afterwards they are on the Daily tab). */
export function HolidayLevels() {
  onMount(() => void refreshHolidays());
  const today = () => localToday(now());
  const set = createMemo(() => holidaySetOn(today()));
  return <Show when={set()}>{(s) => <HolidayBoard set={s()} today={today()} />}</Show>;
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
