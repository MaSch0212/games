// The difficulty range of an Endless mode's "New level": a slider with two handles, from one tier to another (1 Easy
// ... 5 Master); each new level gets a tier drawn at random from it.
import { For } from 'solid-js';
import { createI18n } from './i18n';

const { t } = createI18n({
  en: { range: 'Difficulty of new levels', fromLabel: 'Easiest new level', toLabel: 'Hardest new level' },
  de: { range: 'Schwierigkeit neuer Level', fromLabel: 'Leichtestes neues Level', toLabel: 'Schwerstes neues Level' },
});

export type TierRange = [number, number];
export const FULL_RANGE: TierRange = [1, 5];

/** A range read from storage: two tiers from 1 to `top` (6: Hive's Extreme), the lower first; anything else is Easy to Master. */
export function rangeOf(v: unknown, top = 5): TierRange {
  if (!Array.isArray(v) || v.length !== 2) return [...FULL_RANGE];
  const [a, b] = v.map((x) => Math.round(Number(x)));
  return a >= 1 && b <= top && a <= b ? [a, b] : [...FULL_RANGE];
}

/** A tier drawn at random from the range, each as likely. */
export const tierIn = (r: TierRange, random = Math.random) => r[0] + Math.floor(random() * (r[1] - r[0] + 1));

const KNOB = 30; // px: a handle's width; the stops sit KNOB / 2 in from each end (hub.css .diff-range --knob)

/**
 * labels: the five tiers' names, Easy first (the range is named at the top right). A slot with a dot per tier (in its
 * colour, as on the level tiles) and the chosen span filled; the ends' dots are drawn as handles.
 *
 * The pointer is handled here, not by range inputs (browsers drag those differently, Firefox most of all): a press
 * takes the nearer end to that tier and a drag carries it along; with both ends on one tier the first step's way
 * decides (left: the lower end, right: the upper one). The ends cannot pass each other. Two range inputs, unseen, are
 * there for the keyboard and screen readers.
 */
export function DifficultyRange(props: { labels: string[]; value: TierRange; onChange: (r: TierRange) => void }) {
  const at = (tier: number) => String((tier - 1) / 4); // where a tier sits along the handles' way, 0 to 1
  const name = (tier: number) => props.labels[tier - 1];
  // move one end, never past the other
  const put = (side: 0 | 1, v: number) => {
    const [a, b] = props.value;
    const next: TierRange = side ? [a, Math.max(a, v)] : [Math.min(b, v), b];
    if (next[0] !== a || next[1] !== b) props.onChange(next);
  };
  // the end a step to tier v moves: the nearer one; on a single tier, the one on that side (none while it stays)
  const sideFor = (v: number): 0 | 1 | null => {
    const [a, b] = props.value;
    if (a === b) return v < a ? 0 : v > b ? 1 : null;
    return Math.abs(v - a) <= Math.abs(v - b) && v <= b ? 0 : 1;
  };

  let slot!: HTMLDivElement;
  const tierAt = (x: number) => {
    const r = slot.getBoundingClientRect();
    const f = (x - r.left - KNOB / 2) / Math.max(1, r.width - KNOB);
    return Math.min(5, Math.max(1, Math.round(f * 4) + 1));
  };
  let drag: { id: number; side: 0 | 1 | null } | null = null;
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const v = tierAt(e.clientX);
    drag = { id: e.pointerId, side: sideFor(v) };
    if (drag.side !== null) put(drag.side, v);
    slot.setPointerCapture?.(e.pointerId);
  };
  const moved = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const v = tierAt(e.clientX);
    drag.side ??= sideFor(v);
    if (drag.side !== null) put(drag.side, v);
  };
  const up = (e: PointerEvent) => { if (drag?.id === e.pointerId) drag = null; };

  // keys: an input moves its own end; on a single tier, Left moves the lower end and Right the upper one
  const key = (side: 0 | 1, v: number) => {
    const [a, b] = props.value;
    put(a === b && v !== a ? (v < a ? 0 : 1) : side, v);
  };
  return (
    <div class="diff-range" style={{ '--from': at(props.value[0]), '--to': at(props.value[1]) }}>
      <div class="diff-range-head">
        <span class="muted">{t('range')}</span>
        <strong>{props.value[0] === props.value[1] ? name(props.value[0]) : `${name(props.value[0])} – ${name(props.value[1])}`}</strong>
      </div>
      <div class="diff-range-slot" ref={slot} onPointerDown={down} onPointerMove={moved} onPointerUp={up} onPointerCancel={up}>
        <div class="diff-range-fill" />
        <For each={[1, 2, 3, 4, 5]}>
          {(tier) => (
            <span class="diff-range-stop" aria-hidden="true" data-tier={tier} style={{ '--at': at(tier) }}
              classList={{ on: tier >= props.value[0] && tier <= props.value[1], from: tier === props.value[0], to: tier === props.value[1] }}>
              <i />
            </span>
          )}
        </For>
        <For each={[0, 1] as const}>
          {(side) => (
            <input type="range" min="1" max="5" step="1" value={props.value[side]} aria-label={t(side ? 'toLabel' : 'fromLabel')}
              aria-valuetext={name(props.value[side])}
              onInput={(e) => { key(side, Number(e.currentTarget.value)); e.currentTarget.value = String(props.value[side]); }} />
          )}
        </For>
      </div>
    </div>
  );
}
