// How far something is: levels solved, stars collected, an achievement on its way.
import './progress.css';

export const Progress = (props: { value: number; max: number; label: string }) => (
  <span class="ui-progress" role="progressbar" aria-label={props.label} aria-valuemin="0" aria-valuenow={props.value} aria-valuemax={props.max}>
    <i style={{ width: `${Math.min(100, Math.max(0, props.max ? (props.value / props.max) * 100 : 0))}%` }} />
  </span>
);
