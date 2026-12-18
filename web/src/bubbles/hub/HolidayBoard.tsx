// Bubbles' holiday board on the Levels tab while a holiday is on: the shared board (shared/HolidayBoard.tsx) with the
// holiday levels of state/holiday-levels.ts. The levels are fetched only on the holiday's days.
import { createMemo, createResource, Show } from 'solid-js';
import { HolidayBoard as Board, type BoardGame } from '../../shared/HolidayBoard';
import { now } from '../../shared/holiday';
import { holidaysAround } from '../../sokoban/core/holidays.js';
import { localToday } from '../../sokoban/state/daily';
import { testing } from '../../sokoban/state/testing';
import { t } from '../i18n';
import { Stars } from '../Stars';
import { holidaySetOn, isOpen, loadHolidays, type BubbleHolidayLevel } from '../state/holiday-levels';
import { save } from '../state/save';

const GAME: BoardGame<BubbleHolidayLevel> = {
  isOpen: (l, today) => isOpen(l, today) || testing(),
  done: (l) => save.isDone(l),
  flawless: (l) => save.flawless(l.id),
  optimal: (l) => save.optimal(l.id),
  stars: (l) => <Stars n={save.starsOf(l)} />,
  href: (l) => `/bubbles/holiday/${l.id}`,
  text: (h) => t('holidayText.' + h),
};

/** The board of the holiday that is on, if any. */
export function HolidayLevels() {
  const today = () => localToday(now());
  const on = () => holidaysAround(today()).some((h: { from: string; to: string }) => h.from <= today() && today() <= h.to);
  const [levels] = createResource(on, () => loadHolidays());
  const set = createMemo(() => (levels() ? holidaySetOn(today()) : null));
  return <Show when={set()}>{(s) => <Board set={s()} today={today()} game={GAME} />}</Show>;
}
