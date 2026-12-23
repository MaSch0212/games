// Bubbles' week: seven bubbles, each of its own colour, growing towards Sunday. A solved day's has popped and left its
// ring and drops; those to come are empty glass.
import { Index, Show } from 'solid-js';
import { DayBox, DayFace, type Day } from '../../shared/hub/Day';
import './bubble-week.css';

const RING = 'M57.6 6.7A44 44 0 0 1 80.6 18.3M87.3 26.7A44 44 0 0 1 93.8 45.4M93.6 56.1A44 44 0 0 1 84.7 77.1M77.1 84.7A44 44 0 0 1 62.1 92.3M51.5 94A44 44 0 0 1 25.4 86.5M17.3 79.4A44 44 0 0 1 8.2 63.6M6.1 53.1A44 44 0 0 1 10.5 30.7M17.3 20.6A44 44 0 0 1 43.9 6.4';
const DROPS = [[91.2, 16.6, 3.2], [105, 51, 2.4], [88.1, 86.8, 3.6], [58.8, 105.3, 2.2], [14.6, 90.8, 3.4], [-3, 60.3, 2.4], [5.2, 19.8, 3], [48.1, -5, 2.6], [79, -0.2, 1.8], [29.5, 106.4, 1.6], [-8, 34.5, 1.7]];
const Popped = () => (
  <svg class="bubble-popped" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="44" opacity="0.13" />
    <path d={RING} fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" />
    {DROPS.map(([cx, cy, r]) => <circle cx={cx} cy={cy} r={r} />)}
  </svg>
);

const Bubble = (props: { day: Day }) => (
  <DayBox day={props.day} class="bubble-day">
    <Show when={props.day.state === 'solved'}><Popped /></Show>
    <Show when={props.day.state !== 'solved' || props.day.fresh}><span class="bubble-skin" /></Show>
    <DayFace day={props.day} />
  </DayBox>
);

export const BubbleWeek = (props: { days: Day[] }) => (
  <div class="bubble-week">
    <div class="bubble-row"><Index each={props.days.slice(0, 4)}>{(day) => <Bubble day={day()} />}</Index></div>
    <div class="bubble-row"><Index each={props.days.slice(4)}>{(day) => <Bubble day={day()} />}</Index></div>
  </div>
);
