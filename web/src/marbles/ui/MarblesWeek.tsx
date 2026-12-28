// Marbles' week: seven blocks on a field, each of its own colour and shape. A solved day's has left and only its place is
// there; those to come are still under ice.
import { Index, Show } from 'solid-js';
import { DayBox, DayFace, type Day } from '../../shared/hub/Day';
import './marbles-week.css';

const Block = (props: { day: Day }) => (
  <DayBox day={props.day} class="marbles-day">
    <span class="marbles-place" />
    <Show when={props.day.state !== 'solved' || props.day.fresh}><span class="marbles-block" /></Show>
    <DayFace day={props.day} />
  </DayBox>
);

export const MarblesWeek = (props: { days: Day[] }) => (
  <div class="marbles-week"><Index each={props.days}>{(day) => <Block day={day()} />}</Index></div>
);
