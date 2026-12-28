// Marbles' week: seven marbles on the belt, each of its own colour. A solved day's has found its tray and only its place is
// there; those to come are still of glass without a colour.
import { Index, Show } from 'solid-js';
import { DayBox, DayFace, type Day } from '../../shared/hub/Day';
import './marbles-week.css';

const Marble = (props: { day: Day }) => (
  <DayBox day={props.day} class="marbles-day">
    <span class="marbles-place" />
    <Show when={props.day.state !== 'solved' || props.day.fresh}><span class="marbles-ball" /></Show>
    <DayFace day={props.day} />
  </DayBox>
);

export const MarblesWeek = (props: { days: Day[] }) => (
  <div class="marbles-week"><Index each={props.days}>{(day) => <Marble day={day()} />}</Index></div>
);
