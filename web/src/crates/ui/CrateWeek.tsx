// Crates' week: a storeroom with seven crates, the largest on Sunday. A solved day's crate stands on its goal; the others
// wait just below it, today's with Pim at it, ready to push.
import { Index } from 'solid-js';
import { DayBox, DayFace, type Day } from '../../shared/hub/Day';
import './crate-week.css';

export const CrateWeek = (props: { days: Day[] }) => (
  <div class="crate-week">
    <Index each={props.days}>
      {(day) => <DayBox day={day()} class="crate-day"><span class="crate-goal" /><span class="crate-box"><DayFace day={day()} /></span></DayBox>}
    </Index>
  </div>
);
