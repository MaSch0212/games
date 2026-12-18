// Sokoban's holiday boards: the shared board (shared/HolidayBoard.tsx) with Sokoban's levels, progress and texts. While
// the holiday is on, the board is on top of the Levels tab; afterwards Challenges, Holidays lets players pick it
// (state/holiday-levels.ts).
import type { JSX } from 'solid-js';
import { HolidayBoard as Board, type BoardGame } from '../../shared/HolidayBoard';
import { t } from '../i18n';
import { Stars } from '../Stars';
import { isOpen, type HolidayLevel, type HolidaySet } from '../state/holiday-levels';
import { save } from '../state/save';
import { testing } from '../state/testing';

export { DOOR_ORDER } from '../../shared/HolidayBoard';

const GAME: BoardGame<HolidayLevel> = {
  isOpen: (l, today) => isOpen(l, today) || testing(),
  done: (l) => save.isDone(l),
  flawless: (l) => save.flawless(l.id),
  optimal: (l) => save.optimal(l.id),
  stars: (l) => <Stars n={save.starsOf(l)} assisted={save.assisted(l.id)} />,
  href: (l) => `/sokoban/holiday/${l.id}`,
  text: (h) => t(`holidayText.${h}`),
};

/** A holiday's levels as its board. today: this device's date 'YYYY-MM-DD'. */
export function HolidayBoard(props: { set: HolidaySet; today: string; head?: JSX.Element }) {
  return <Board set={props.set} today={props.today} head={props.head} game={GAME} />;
}
