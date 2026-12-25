// The star meter: the points so far against the marks for the stars (in a level, and on the help's card about them). A
// mark's star is filled once the points reach it.
import { For } from 'solid-js';
import { Icon } from '../Icon';
import './star-meter.css';

/** `marks`: the points for each star, the most last (Bubbles: three; Jewels: two, as a win alone gives the first). */
export function StarMeter(props: { value: number; marks: number[]; label: string }) {
  const most = () => props.marks[props.marks.length - 1]!;
  const at = (v: number) => Math.max(0, Math.min(100, (v / Math.max(most() * 1.12, 1)) * 100));
  return (
    <div class="ui-star-meter" role="meter" aria-label={props.label} aria-valuemin={0} aria-valuemax={most()} aria-valuenow={Math.min(props.value, most())}>
      <i style={{ width: `${at(props.value)}%` }} classList={{ 'ui-star-none': !props.value }}><b>{props.value.toLocaleString(document.documentElement.lang || undefined)}</b></i>
      <For each={props.marks}>{(v) => <span classList={{ 'ui-star-on': props.value >= v }} style={{ left: `${at(v)}%` }}><Icon name="star" class="ui-i" /></span>}</For>
    </div>
  );
}
