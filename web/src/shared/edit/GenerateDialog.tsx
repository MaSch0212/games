// A new level made for the editor: how hard, how large and with what, then the wait, then the level or "none found",
// from which one can try again or change the options. The options are those of Endless (hub/options.ts) and a difficulty.
// (Making and its failure are the same as in hub/MakeLevel.tsx, the choice of features as in hub/OptionsDialog.tsx,
// which were built at the same time.)
import { createMemo, createSignal, For, onCleanup, Show } from 'solid-js';
import type { EndlessOptions } from '../hub/options';
import { Icon } from '../Icon';
import { layout } from '../layout';
import { Button } from '../ui/Button';
import { Choice } from '../ui/Choice';
import { Dialog } from '../ui/Dialog';
import { Pim } from '../ui/Pim';
import { RangeBar, type Range, type Stop } from '../ui/RangeBar';
import { t } from './strings';
import './generate-dialog.css';

export type Making<T> = { promise: Promise<T | null>; cancel: () => void };
/** `range`: the easiest and the hardest, counted from 0; `size` too, where the game has sizes */
export type GenerateOptions = EndlessOptions & { range: Range };
export type GenerateOf = {
  /** the difficulties, Easy first */
  tiers: string[];
  /** missing: the size is given (Hive fills the comb that is drawn) */
  sizes?: string[];
  features: { title: string; items: { id: string; name: string }[]; note?: (o: GenerateOptions) => string | undefined };
  /** a picture for each feature by its id */
  pictures: () => Record<string, string>;
  /** in place of "The new level replaces what is on the board" */
  text?: string;
};

const colour = (i: number) => (i < 5 ? `var(--ui-tier-${i + 1})` : 'var(--ui-tier-4-text)');

function Options(props: { of: GenerateOf; value: GenerateOptions; onValue: (o: GenerateOptions) => void; onGo: () => void; onClose: () => void }) {
  const set = (x: Partial<GenerateOptions>) => props.onValue({ ...props.value, ...x });
  const all = () => props.of.features.items.map((x) => x.id), mix = () => props.value.mode === 'mix';
  const on = (id: string) => (mix() ? !props.value.off.includes(id) : props.value.pick.includes(id));
  /** these are on, the others off, in the way that is open */
  const turn = (ids: string[]) => set(mix() ? { off: all().filter((f) => !ids.includes(f)) } : { pick: ids });
  const pictures = createMemo(() => props.of.pictures());
  const said = () => {
    const k = all().filter(on).length, n = all().length;
    if (!mix()) return k ? t('picked', { n: k }) : t('picked0');
    return k === n ? t('allOn', { n }) : k ? t('someOn', { k, n }) : t('noneOn');
  };
  const stops = (names: string[], tiers?: boolean): Stop[] => names.map((name, i) => (tiers ? { name, colour: colour(i) } : { name }));
  const two = () => layout() !== 'phone' && layout() !== 'tablet';
  return (
    <Dialog class={`ui-generate ${two() ? 'ui-generate-two' : ''}`} width={two() ? 850 : 510} full text="start" label={t('genTitle')} title={t('genTitle')} onClose={props.onClose}
      actions={<Button kind="gold" icon="wand-sparkles" sfx="open" onClick={() => props.onGo()}>{t('generate')}</Button>}>
      <div class="ui-generate-in">
        <div class="ui-generate-part">
          <p>{props.of.text ?? t('genText')}</p>
          <RangeBar label={t('difficulty')} fromLabel={t('easiest')} toLabel={t('hardest')} stops={stops(props.of.tiers, true)} value={props.value.range} onChange={(range) => set({ range })} />
          <Show when={props.of.sizes}>{(sizes) => <RangeBar label={t('size')} fromLabel={t('smallest')} toLabel={t('largest')} stops={stops(sizes())} value={props.value.size ?? [0, sizes().length - 1]} names onChange={(size) => set({ size })} />}</Show>
        </div>
        <div class="ui-generate-part" role="group" aria-label={props.of.features.title}>
          <h3>{props.of.features.title}</h3>
          <Choice<'mix' | 'pick'> label={t('how')} wide gold value={props.value.mode} onChange={(mode) => set({ mode })} options={[{ id: 'mix', name: t('mix'), icon: 'shuffle' }, { id: 'pick', name: t('pick'), icon: 'check' }]} />
          <p>{t(mix() ? 'mixText' : 'pickText')}</p>
          <div class="ui-generate-head"><strong role="status">{said()}</strong><span><Button kind="quiet" sfx="toggle" onClick={() => turn(all())}>{t('allOf')}</Button><Button kind="quiet" sfx="toggle" onClick={() => turn([])}>{t('none')}</Button></span></div>
          <div class="ui-generate-things">
            <For each={props.of.features.items}>{(x) => (
              <button type="button" role="checkbox" class="ui-generate-thing" aria-checked={on(x.id) ? 'true' : 'false'} data-sfx="toggle" onClick={() => turn(all().filter((f) => (f === x.id ? !on(f) : on(f))))}>
                <span class="ui-generate-picture"><Show when={pictures()[x.id]}>{(src) => <img src={src()} alt="" draggable={false} />}</Show></span>
                <span>{x.name}</span>
                <Show when={on(x.id)}><span class="ui-generate-tick"><Icon name="check" class="ui-i" /></span></Show>
              </button>
            )}</For>
          </div>
          <Show when={props.of.features.note?.(props.value)}>{(note) => <p>{note()}</p>}</Show>
        </div>
      </div>
    </Dialog>
  );
}

/**
 * `value`: the options now, kept by the game; `make`: starts the work, null when it finds none; `onDone`: a level is
 * there (put it on the board as one step, then close this). Closing it stops the work.
 */
export function GenerateDialog<T>(props: { of: GenerateOf; value: GenerateOptions; onValue: (o: GenerateOptions) => void; make: (o: GenerateOptions) => Making<T>; onDone: (made: T) => void; onClose: () => void }) {
  const [stage, setStage] = createSignal<'options' | 'making' | 'failed'>('options');
  let job: Making<T> | null = null;
  const stop = () => { const was = job; job = null; was?.cancel(); };
  onCleanup(stop);
  const go = () => {
    stop();
    setStage('making');
    const mine = (job = props.make(props.value));
    const settle = (made: T | null) => {
      if (job !== mine) return; // cancelled
      job = null;
      if (made) props.onDone(made); else setStage('failed');
    };
    mine.promise.then(settle, () => settle(null));
  };
  const close = () => { stop(); props.onClose(); };
  return (
    <>
      <Show when={stage() === 'options'}><Options of={props.of} value={props.value} onValue={props.onValue} onGo={go} onClose={close} /></Show>
      <Show when={stage() === 'making'}>
        <Dialog class="ui-generating" width={330} label={t('making')} title={t('making')} picture={<Pim size={96} motion="bob" />} cross={false} onClose={close} actions={<Button sfx="close" onClick={close}>{t('cancel')}</Button>}>
          <p role="status">{t('makingText')}</p>
          <span class="ui-generating-run" aria-hidden="true"><i /></span>
        </Dialog>
      </Show>
      <Show when={stage() === 'failed'}>
        <Dialog role="alertdialog" class="ui-generating" label={t('failed')} title={t('failed')} cross={false} onClose={close} picture={<Pim size={96} mood="shocked" />}
          actions={<><Button icon="sliders-horizontal" onClick={() => setStage('options')}>{t('options')}</Button><Button kind="gold" icon="rotate-ccw" onClick={go}>{t('again')}</Button></>}>
          <p>{t('failedText')}</p><p>{t('failedMore')}</p>
        </Dialog>
      </Show>
    </>
  );
}
