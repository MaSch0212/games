// A value set by dragging, such as a volume. `muted`: kept, but not in use now (drawn grey). `onEnd`: let go.
import './slider.css';

export const Slider = (props: { label: string; value: number; min: number; max: number; step?: number; muted?: boolean; text?: (v: number) => string; onChange: (v: number) => void; onEnd?: () => void }) => (
  <input type="range" class="ui-slider" classList={{ 'ui-slider-muted': props.muted }} aria-label={props.label}
    min={props.min} max={props.max} step={props.step ?? 1} value={props.value} aria-valuetext={props.text?.(props.value)}
    style={{ '--at': `${((props.value - props.min) / (props.max - props.min)) * 100}%` }}
    onInput={(e) => props.onChange(Number(e.currentTarget.value))} onChange={() => props.onEnd?.()} />
);
