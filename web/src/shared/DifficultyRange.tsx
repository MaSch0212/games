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

/** A range read from storage: two tiers 1-5, the lower first; anything else is the full range. */
export function rangeOf(v: unknown): TierRange {
  if (!Array.isArray(v) || v.length !== 2) return [...FULL_RANGE];
  const [a, b] = v.map((x) => Math.round(Number(x)));
  return a >= 1 && b <= 5 && a <= b ? [a, b] : [...FULL_RANGE];
}

/** A tier drawn at random from the range, each as likely. */
export const tierIn = (r: TierRange, random = Math.random) => r[0] + Math.floor(random() * (r[1] - r[0] + 1));

/**
 * labels: the five tiers' names, Easy first (the range is named at the top right). A slot with a dot per tier (in its
 * colour, as on the level tiles) and the chosen span filled; two range inputs on it (only their
 * handles, rings around a tier's dot, take the pointer), which may meet but not pass each other. Tapping a tier's
 * dot moves the nearer handle there.
 */
export function DifficultyRange(props: { labels: string[]; value: TierRange; onChange: (r: TierRange) => void }) {
  const at = (tier: number) => String((tier - 1) / 4); // where a tier sits along the handles' way, 0 to 1
  // Which end a drag (or key presses) moves, fixed at its first step: an input's own end, except when both ends are on
  // one tier, where both handles lie on each other: then the way it goes decides (left: the lower end, right: the upper).
  let grab: 0 | 1 | null = null;
  const move = (side: 0 | 1, v: number) => {
    const [a, b] = props.value;
    if (grab === null) grab = a === b && v !== a ? (v < a ? 0 : 1) : side;
    props.onChange(grab ? [a, Math.max(a, v)] : [Math.min(b, v), b]);
  };
  const release = () => { grab = null; };
  const tap = (tier: number) => {
    const [a, b] = props.value;
    if (tier < a || (tier <= b && tier - a <= b - tier)) props.onChange([tier, b]);
    else props.onChange([a, tier]);
  };
  const name = (tier: number) => props.labels[tier - 1];
  return (
    <div class="diff-range" style={{ '--from': at(props.value[0]), '--to': at(props.value[1]) }}>
      <div class="diff-range-head">
        <span class="muted">{t('range')}</span>
        <strong>{props.value[0] === props.value[1] ? name(props.value[0]) : `${name(props.value[0])} – ${name(props.value[1])}`}</strong>
      </div>
      <div class="diff-range-slot">
        <div class="diff-range-fill" />
        <For each={[1, 2, 3, 4, 5]}>
          {(tier) => (
            // a plain element, not a button: Firefox does not stretch an absolute button between top and bottom
            // the handles' rings are drawn here, around the dot (the inputs' own handles are invisible), so both share
            // one position and no rounding can set them apart
            <span class="diff-range-stop" aria-hidden="true" data-tier={tier} style={{ '--at': at(tier) }}
              classList={{ on: tier >= props.value[0] && tier <= props.value[1], from: tier === props.value[0], to: tier === props.value[1] }}
              onClick={() => tap(tier)}>
              <i />
            </span>
          )}
        </For>
        <For each={[0, 1] as const}>
          {(side) => (
            <input type="range" min="1" max="5" step="1" value={props.value[side]} aria-label={t(side ? 'toLabel' : 'fromLabel')}
              aria-valuetext={name(props.value[side])}
              onInput={(e) => { move(side, Number(e.currentTarget.value)); e.currentTarget.value = String(props.value[side]); }}
              onChange={release} onPointerUp={release} onBlur={release} onKeyUp={release} />
          )}
        </For>
      </div>
    </div>
  );
}
