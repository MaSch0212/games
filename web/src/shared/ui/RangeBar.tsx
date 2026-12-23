// From one stop to another (difficulties, sizes): a groove with a dot per stop and a handle at each end.
//
// The pointer is handled here, not by range inputs (browsers drag those differently, Firefox most of all): a press
// takes the nearer end to that stop and a drag carries it along; with both ends on one stop the first step's way decides
// (left: the lower end, right: the upper one). The ends cannot pass each other. Two range inputs, unseen, are there for
// the keyboard and screen readers.
import { For, Show } from 'solid-js';
import { Icon } from '../Icon';
import { createI18n } from '../i18n';
import './range-bar.css';

const { t } = createI18n({ en: { fromTo: '{a} to {b}' }, de: { fromTo: '{a} bis {b}' } });

export type Stop = { name: string; colour?: string; icon?: string };
/** Two stops, counted from 0, the lower first. */
export type Range = [number, number];

/** `whole`: what the whole bar is called ("Any"), in place of its two ends. */
export const rangeName = (stops: Stop[], [a, b]: Range, whole?: string) => (whole && a === 0 && b === stops.length - 1 ? whole : a === b ? stops[a].name : t('fromTo', { a: stops[a].name, b: stops[b].name }));

const KNOB = 44; // px: a stop's width; the first and last sit half of it in from the ends (range-bar.css --knob)

/** `label` names the bar; its value in words stands at its right (`whole`: from the first stop to the last); `names`: every stop's name below it. */
export function RangeBar(props: { label: string; fromLabel: string; toLabel: string; stops: Stop[]; value: Range; whole?: string; names?: boolean; onChange: (v: Range) => void }) {
  const last = () => props.stops.length - 1;
  const at = (i: number) => String(last() ? i / last() : 0);
  /** Moves one end, never past the other. */
  const put = (side: 0 | 1, v: number) => {
    const [a, b] = props.value;
    const next: Range = side ? [a, Math.max(a, v)] : [Math.min(b, v), b];
    if (next[0] !== a || next[1] !== b) props.onChange(next);
  };
  /** The end a step to stop v moves: the nearer one; on a single stop the one on that side (none while it stays). */
  const sideFor = (v: number): 0 | 1 | null => {
    const [a, b] = props.value;
    if (a === b) return v < a ? 0 : v > b ? 1 : null;
    return Math.abs(v - a) <= Math.abs(v - b) && v <= b ? 0 : 1;
  };

  let slot!: HTMLDivElement;
  const stopAt = (x: number) => {
    const r = slot.getBoundingClientRect();
    return Math.min(last(), Math.max(0, Math.round(((x - r.left - KNOB / 2) / Math.max(1, r.width - KNOB)) * last())));
  };
  let drag: { id: number; side: 0 | 1 | null } | null = null;
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const v = stopAt(e.clientX);
    drag = { id: e.pointerId, side: sideFor(v) };
    if (drag.side !== null) put(drag.side, v);
    slot.setPointerCapture?.(e.pointerId);
  };
  const moved = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const v = stopAt(e.clientX);
    drag.side ??= sideFor(v);
    if (drag.side !== null) put(drag.side, v);
  };
  const up = (e: PointerEvent) => { if (drag?.id === e.pointerId) drag = null; };
  /** An input moves its own end; on a single stop, left moves the lower end and right the upper one, and the focus goes along. */
  const key = (side: 0 | 1, v: number) => {
    const [a, b] = props.value, to = a === b && v !== a ? (v < a ? 0 : 1) : side;
    put(to, v);
    if (to !== side) slot.querySelectorAll('input')[to].focus();
  };

  return (
    <div class="ui-range" role="group" aria-label={props.label} style={{ '--from': at(props.value[0]), '--to': at(props.value[1]) }}>
      <div class="ui-range-head"><span>{props.label}</span><strong>{rangeName(props.stops, props.value, props.whole)}</strong></div>
      <div class="ui-range-slot" ref={slot} onPointerDown={down} onPointerMove={moved} onPointerUp={up} onPointerCancel={up}>
        <div class="ui-range-fill" />
        <For each={props.stops}>
          {(s, i) => (
            <span class="ui-range-stop" aria-hidden="true" style={{ '--at': at(i()), '--c': s.colour ?? 'var(--ui-accent)' }}
              classList={{ 'ui-on': i() >= props.value[0] && i() <= props.value[1], 'ui-range-end': i() === props.value[0] || i() === props.value[1], 'ui-range-from': i() === props.value[0], 'ui-range-to': i() === props.value[1] }}>
              <i><Show when={s.icon}>{(n) => <Icon name={n()} class="ui-range-icon" />}</Show></i>
            </span>
          )}
        </For>
        <For each={[0, 1] as const}>
          {(side) => (
            <input type="range" data-end={side ? 'to' : 'from'} min="0" max={last()} step="1" value={props.value[side]} aria-label={side ? props.toLabel : props.fromLabel}
              aria-valuetext={props.stops[props.value[side]].name}
              onInput={(e) => { const el = e.currentTarget; key(side, Number(el.value)); el.value = String(props.value[side]); }} />
          )}
        </For>
      </div>
      <Show when={props.names}>
        <div class="ui-range-names" aria-hidden="true">
          <For each={props.stops}>{(s, i) => <span style={{ '--at': at(i()) }} classList={{ 'ui-on': i() >= props.value[0] && i() <= props.value[1] }}>{s.name}</span>}</For>
        </div>
      </Show>
    </div>
  );
}
