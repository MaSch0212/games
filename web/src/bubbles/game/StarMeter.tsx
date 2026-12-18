// Bubbles: the star meter, the points so far against the marks for one, two and three stars (in a level, and on the
// tutorial's stars card). Each mark has a line down to the bar and fills its stars once reached.
import { Icon } from '../../shared/Icon';

export function StarMeter(props: { value: number; one: number; two: number; three: number; label: string }) {
  const max = () => Math.max(props.three * 1.12, 1);
  return (
    <div class="star-meter" role="meter" aria-label={props.label} aria-valuemin={0} aria-valuemax={props.three} aria-valuenow={Math.min(props.value, props.three)}>
      <div class="fill" style={{ width: `${Math.min(100, (props.value / max()) * 100)}%` }} />
      {[props.one, props.two, props.three].map((v, k) => (
        <span class="mark" classList={{ on: props.value >= v }} style={{ left: `${(v / max()) * 100}%` }}>
          {Array.from({ length: k + 1 }, () => <Icon name="star" class="i star" />)}
        </span>
      ))}
    </div>
  );
}
