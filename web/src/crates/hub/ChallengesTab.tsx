// The "Challenges" tab: a switch between the daily challenges (see DailyTab) and the holiday levels: the holiday that is
// on, then those that are over, one holiday at a time. The address says which one is open (#daily, #holidays), so
// coming back from a level shows the same one.
import { useNavigate } from '@solidjs/router';
import { createMemo, createSignal, For, onMount, Show } from 'solid-js';
import { now } from '../../shared/holiday';
import { HOLIDAY_LEVELS } from '../core/holidays.js';
import { t, tr } from '../i18n';
import { localToday } from '../state/daily';
import { holidaySetOn, pastHolidaySets, refreshHolidays, type HolidaySet } from '../state/holiday-levels';
import { save } from '../state/save';
import { DailyTab } from './DailyTab';
import { HolidayLevels } from './HolidayCards';
import { HolidayBoard } from './HolidayBoard';

export type ChallengesView = 'daily' | 'holidays';

export function ChallengesTab(props: { view: ChallengesView }) {
  const navigate = useNavigate();
  const views: { id: ChallengesView; label: string }[] = [{ id: 'daily', label: 'tabDaily' }, { id: 'holidays', label: 'viewHolidays' }];
  return (
    <>
      <div class="view-switch">
        <For each={views}>
          {(v) => (
            <button type="button" aria-pressed={props.view === v.id ? 'true' : 'false'}
              onClick={() => navigate(`/crates#${v.id}`, { replace: true, scroll: false })}>{t(v.label)}</button>
          )}
        </For>
      </div>
      <Show when={props.view === 'holidays'} fallback={<DailyTab />}><HolidaysTab /></Show>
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
        <PastHolidays />
      </Show>
    </>
  );
}

const PICKED_HOLIDAY = 'crates.holidays.picked';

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
          <select aria-label={t('holidayPick')} onChange={(e) => pick(e.currentTarget.value)}>
            <For each={sets()}>{(x) => <option value={setKey(x)} selected={x === s()}>{option(x)}</option>}</For>
          </select>
          <HolidayBoard set={s()} today={today} />
        </div>
      )}
    </Show>
  );
}

