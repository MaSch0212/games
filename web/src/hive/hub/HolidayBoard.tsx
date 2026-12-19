// Hive's holiday board on the Levels tab while a holiday is on: the shared board (shared/HolidayBoard.tsx) with the
// holiday levels of state/holiday-levels.ts, from the server (asked again when the board is shown).
import { createMemo, onMount, Show } from 'solid-js';
import { HolidayBoard as Board, type BoardGame } from '../../shared/HolidayBoard';
import { now } from '../../shared/holiday';
import { localToday } from '../../sokoban/state/daily';
import { testing } from '../../sokoban/state/testing';
import { t } from '../i18n';
import { Stars } from '../Stars';
import { holidaySetOn, isOpen, refreshHolidays, type HiveHolidayLevel, type HiveHolidaySet } from '../state/holiday-levels';
import { save } from '../state/save';

const GAME: BoardGame<HiveHolidayLevel> = {
  isOpen: (l, today) => isOpen(l, today) || testing(),
  done: (l) => save.isDone(l),
  flawless: (l) => save.flawless(l.id),
  optimal: (l) => save.swift(l.id), // Hive's second badge, Swift, in Optimal's place
  stars: (l) => <Stars n={save.starsOf(l)} assisted={save.assisted(l.id)} />,
  href: (l) => `/hive/holiday/${l.id}`,
  text: (h) => t('holidayText.' + h),
};

/** The board of the holiday that is on, if any. */
export function HolidayLevels() {
  onMount(() => void refreshHolidays());
  const today = () => localToday(now());
  const set = createMemo(() => holidaySetOn(today()));
  return <Show when={set()}>{(s) => <Board set={s()} today={today()} game={GAME} />}</Show>;
}

/** The board of a holiday that is over. */
export function PastHolidayBoard(props: { set: HiveHolidaySet; today: string }) {
  return <Board set={props.set} today={props.today} game={GAME} />;
}
