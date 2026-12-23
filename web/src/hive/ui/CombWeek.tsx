// Hive's week: seven cells of a comb. A solved day's is open and full of honey; the others are capped with wax, today's
// the brightest.
import { Index, Show } from 'solid-js';
import { DayBox, DayFace, type Day } from '../../shared/hub/Day';
import './comb-week.css';

const Cell = (props: { day: Day }) => (
  <DayBox day={props.day} class="comb-day">
    <Show when={props.day.state === 'solved'}><span class="comb-fill comb-honey" /></Show>
    <Show when={props.day.state !== 'solved' || props.day.fresh}><span class="comb-fill comb-wax"><i /></span></Show>
    <DayFace day={props.day} />
  </DayBox>
);

export const CombWeek = (props: { days: Day[] }) => (
  <div class="comb-week">
    <div class="comb-row"><Index each={props.days.slice(0, 4)}>{(day) => <Cell day={day()} />}</Index></div>
    <div class="comb-row"><Index each={props.days.slice(4)}>{(day) => <Cell day={day()} />}</Index></div>
  </div>
);
