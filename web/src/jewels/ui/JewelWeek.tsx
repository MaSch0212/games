// Jewels' week: seven wells of a tray, one for each day, with a jewel of its own. An open day shows it faint, a solved one
// has it set; those to come are empty.
import { For, Index, Show } from 'solid-js';
import { DayBox, DayFace, type Day } from '../../shared/hub/Day';
import { JEWELS } from '../core/cells.js';
import { cellPicture } from '../game/pictures';
import './jewel-week.css';

const Jewel = (props: { day: Day }) => (
  <DayBox day={props.day} class="jewel-day">
    <span class="jewel-well" />
    <Show when={props.day.state === 'open' || props.day.state === 'solved'}><img class="jewel-set" src={cellPicture(`${JEWELS[props.day.index]}.`)} alt="" /></Show>
    <DayFace day={props.day} />
  </DayBox>
);

export const JewelWeek = (props: { days: Day[] }) => (
  <div class="jewel-week"><For each={[[0, 4], [4, 7]]}>{([a, b]) => <div class="jewel-row"><Index each={props.days.slice(a, b)}>{(day) => <Jewel day={day()} />}</Index></div>}</For></div>
);
