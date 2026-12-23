// A new level made for the editor: how hard, how large and with what, then the wait, then the level or "none found",
// from which one can try again or change the options. The options are those of Endless (hub/options.ts) and a difficulty.
import { createSignal, Show } from 'solid-js';
import { type Features, FeatureTiles, FeatureWay, picturesOf } from '../hub/FeatureChoice';
import { type Job, MakeLevel } from '../hub/MakeLevel';
import type { EndlessOptions } from '../hub/options';
import { layout } from '../layout';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { RangeBar, type Range, type Stop } from '../ui/RangeBar';
import { t } from './strings';

/** `range`: the easiest and the hardest, counted from 0; `size` too, where the game has sizes */
export type GenerateOptions = EndlessOptions & { range: Range };
export type GenerateOf = {
  /** the difficulties, Easy first */
  tiers: string[];
  /** missing: the size is given (Hive fills the comb that is drawn) */
  sizes?: string[];
  features: Features;
  /** a picture for each feature by its id, and px: how high they are (42 when left out) */
  pictures: () => Record<string, string>;
  height?: number;
  /** in place of "The new level replaces what is on the board" */
  text?: string;
};

const colour = (i: number) => (i < 5 ? `var(--ui-tier-${i + 1})` : 'var(--ui-tier-4-text)');

function Options(props: { of: GenerateOf; value: GenerateOptions; onValue: (o: GenerateOptions) => void; onGo: () => void; onClose: () => void }) {
  const set = (x: Partial<GenerateOptions>) => props.onValue({ ...props.value, ...x });
  const pictures = picturesOf(() => props.of.pictures());
  const stops = (names: string[], tiers?: boolean): Stop[] => names.map((name, i) => (tiers ? { name, colour: colour(i) } : { name }));
  const two = () => layout() !== 'phone' && layout() !== 'tablet';
  return (
    <Dialog class={`ui-features ${two() ? 'ui-features-two' : ''}`} width={two() ? 850 : 510} text="start" label={t('genTitle')} title={t('genTitle')} onClose={props.onClose}
      actions={<Button kind="gold" icon="wand-sparkles" sfx="open" onClick={() => props.onGo()}>{t('generate')}</Button>}>
      <div class="ui-features-body">
        <div class="ui-features-side">
          <p>{props.of.text ?? t('genText')}</p>
          <RangeBar label={t('difficulty')} fromLabel={t('easiest')} toLabel={t('hardest')} stops={stops(props.of.tiers, true)} value={props.value.range} onChange={(range) => set({ range })} />
          <Show when={props.of.sizes}>{(sizes) => <RangeBar label={t('size')} fromLabel={t('smallest')} toLabel={t('largest')} stops={stops(sizes())} value={props.value.size ?? [0, sizes().length - 1]} names onChange={(size) => set({ size })} />}</Show>
        </div>
        <div class="ui-features-side">
          <FeatureWay of={props.of.features} value={props.value} onChange={set} />
          <FeatureTiles of={props.of.features} value={props.value} onChange={set} pictures={pictures()} height={props.of.height} cols={props.of.features.items.length <= 8 ? 4 : undefined} />
        </div>
      </div>
    </Dialog>
  );
}

/**
 * `value`: the options now, kept by the game; `make`: starts the work, null when it finds none; `onDone`: a level is
 * there (put it on the board as one step, then close this). Closing it stops the work.
 */
export function GenerateDialog<T>(props: { of: GenerateOf; value: GenerateOptions; onValue: (o: GenerateOptions) => void; make: (o: GenerateOptions) => Job<T>; onDone: (made: T) => void; onClose: () => void }) {
  const [making, setMaking] = createSignal(false);
  return (
    <Show when={making()} fallback={<Options of={props.of} value={props.value} onValue={props.onValue} onGo={() => setMaking(true)} onClose={props.onClose} />}>
      <MakeLevel make={() => props.make(props.value)} onDone={props.onDone} onOptions={() => setMaking(false)} onClose={props.onClose} />
    </Show>
  );
}
