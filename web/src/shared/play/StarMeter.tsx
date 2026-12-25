// Bubbles: the star meter, the points so far against the marks for one, two and three stars (in a level, and on the
// tutorial's stars card). A mark's star is filled once the points reach it.
import { For } from 'solid-js';
import { Icon } from '../../shared/Icon';
import './star-meter.css';

export function StarMeter(props: { value: number; one: number; two: number; three: number; label: string }) {
  const at = (v: number) => Math.max(0, Math.min(100, (v / Math.max(props.three * 1.12, 1)) * 100));
  return (
    <div class="bubbles-meter" role="meter" aria-label={props.label} aria-valuemin={0} aria-valuemax={props.three} aria-valuenow={Math.min(props.value, props.three)}>
      <i style={{ width: `${at(props.value)}%` }} classList={{ none: !props.value }}><b>{props.value.toLocaleString(document.documentElement.lang || undefined)}</b></i>
      <For each={[props.one, props.two, props.three]}>{(v) => <span classList={{ on: props.value >= v }} style={{ left: `${at(v)}%` }}><Icon name="star" class="ui-i" /></span>}</For>
    </div>
  );
}
