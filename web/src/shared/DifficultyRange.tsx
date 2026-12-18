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
 * labels: the five tiers' names, Easy first. Two range inputs on one track (only their handles take the pointer); the
 * handles may meet (a single tier) but not pass each other. Tapping a tier's name moves the nearer handle to it.
 */
export function DifficultyRange(props: { labels: string[]; value: TierRange; onChange: (r: TierRange) => void }) {
  const at = (tier: number) => String((tier - 1) / 4); // where a tier sits along the handles' way, 0 to 1
  const set = (side: 0 | 1, v: number) => {
    const [a, b] = props.value;
    props.onChange(side ? [a, Math.max(a, v)] : [Math.min(b, v), b]);
  };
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
      <div class="diff-range-track">
        <div class="diff-range-fill" />
        <For each={[0, 1] as const}>
          {(side) => (
            <input type="range" min="1" max="5" step="1" value={props.value[side]} aria-label={t(side ? 'toLabel' : 'fromLabel')}
              aria-valuetext={name(props.value[side])} data-tier={props.value[side]}
              onInput={(e) => { set(side, Number(e.currentTarget.value)); e.currentTarget.value = String(props.value[side]); }} />
          )}
        </For>
      </div>
      <div class="diff-range-ticks" aria-hidden="true">
        <For each={props.labels}>
          {(l, i) => <button type="button" tabIndex={-1} data-tier={i() + 1} style={{ '--at': at(i() + 1) }} classList={{ on: i() + 1 >= props.value[0] && i() + 1 <= props.value[1] }} onClick={() => tap(i() + 1)}>{l}</button>}
        </For>
      </div>
    </div>
  );
}
