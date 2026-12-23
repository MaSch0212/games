// The Options for new levels (options.ts): the size, the cells and the special things they may have. Nothing counts until
// Save; closing changes nothing. On wide screens in two columns, so nothing has to scroll.
import { createSignal, For, Show } from 'solid-js';
import { layout } from '../layout';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { RangeBar, rangeName } from '../ui/RangeBar';
import { t } from './endless-strings';
import { type Features, FeatureTiles, FeatureWay, picturesOf, type Thing, ThingTile } from './FeatureChoice';
import type { EndlessOptions } from './options';
import './options-dialog.css';

/** What a game's Options hold. */
export type OptionsOf = {
  /** the special things a level may have */
  features: Features;
  /** the sizes' names, smallest first */
  sizes?: string[];
  /** the kinds of cells, of which one always stays on */
  cells?: Thing[];
  /** a picture for each thing and cell by its id, in the theme that is shown; asked for once the dialog is there */
  pictures: () => Record<string, string>;
  /** px: how high the pictures of the things are (42 when left out) and those of the cells */
  height?: number; cellHeight?: number;
};

const stopsOf = (sizes: string[]) => sizes.map((name) => ({ name }));
const cap = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/** What differs from the start, in one line ("Large · only Ice, Lasers"); '' when nothing does. */
export function summary(of: OptionsOf, o: EndlessOptions, start: EndlessOptions): string {
  const parts: string[] = [], { items } = of.features;
  const names = (ids: string[], from: Thing[]) => from.filter((x) => ids.includes(x.id)).map((x) => x.name).join(', ');
  if (of.cells && o.tilings && o.tilings.length !== start.tilings?.length) parts.push(names(o.tilings, of.cells));
  if (of.sizes && o.size && String(o.size) !== String(start.size)) parts.push(rangeName(stopsOf(of.sizes), o.size, t('anySize')));
  const list = o.mode === 'mix' ? items.filter((x) => !o.off.includes(x.id)).map((x) => x.id) : o.pick;
  if (o.mode === 'pick' || o.off.length) {
    if (!list.length) parts.push(t('plain'));
    else if (o.mode === 'mix' && o.off.length <= 3) parts.push(t('without', { list: names(o.off, items) }));
    else if (list.length <= 4) parts.push(t('only', { list: names(list, items) }));
    else parts.push(t('onlyN', { k: list.length, n: items.length }));
  }
  return cap(parts.join(' · '));
}

/** `hint`: what the chosen difficulty means for the choice (Hive's Extreme). */
export function OptionsDialog(props: { of: OptionsOf; value: EndlessOptions; start: EndlessOptions; hint?: string; onSave: (o: EndlessOptions) => void; onClose: () => void }) {
  const [draft, setDraft] = createSignal(props.value);
  const set = (x: Partial<EndlessOptions>) => setDraft({ ...draft(), ...x });
  const cells = () => draft().tilings ?? [];
  const toggleCell = (id: string) => set({ tilings: props.of.cells!.map((x) => x.id).filter((c) => (c === id ? !cells().includes(c) : cells().includes(c))) });

  const pictures = picturesOf(() => props.of.pictures());
  // two parts beside each other where there is something to stand beside the things
  const two = () => !!(props.of.sizes || props.of.cells) && layout() !== 'phone' && layout() !== 'tablet';
  const width = () => (!two() ? 510 : props.of.cells ? 780 : 850);
  const Way = () => <FeatureWay of={props.of.features} value={draft()} onChange={set} hint={props.hint} />;
  return (
    <Dialog class={`ui-features ui-options ${two() ? 'ui-features-two' : ''}`} label={t('title')} title={t('title')} text="start" width={width()} onClose={props.onClose}
      actions={<>
        <Button icon="rotate-ccw" onClick={() => setDraft(props.start)}>{t('reset')}</Button>
        <Button icon="check" kind="gold" onClick={() => props.onSave(draft())}>{t('save')}</Button>
      </>}>
      <div class="ui-features-body">
        <Show when={props.of.sizes || props.of.cells}>
          <div class="ui-features-side">
            <Show when={props.of.cells}>{(list) => (
              <div class="ui-features-part" role="group" aria-label={t('cells')}>
                <div class="ui-features-head"><h3>{t('cells')}</h3><span>{t('oneCell')}</span></div>
                <div class="ui-features-grid ui-features-cells" style={{ '--picture': `${props.of.cellHeight ?? 52}px` }}>
                  <For each={list()}>{(c) => <ThingTile thing={c} picture={pictures()[c.id]} on={cells().includes(c.id)} last={cells().length === 1 && cells()[0] === c.id} onClick={() => toggleCell(c.id)} />}</For>
                </div>
              </div>
            )}</Show>
            <Show when={props.of.sizes}>{(sizes) => (
              <RangeBar label={t('size')} fromLabel={t('smallest')} toLabel={t('largest')} stops={stopsOf(sizes())} value={draft().size!} whole={t('any')} names onChange={(size) => set({ size })} />
            )}</Show>
            <Show when={!props.of.cells}><Way /></Show>
          </div>
        </Show>
        <div class="ui-features-side">
          <Show when={props.of.cells || !props.of.sizes}><Way /></Show>
          <FeatureTiles of={props.of.features} value={draft()} onChange={set} pictures={pictures()} cols={props.of.cells ? 4 : undefined} height={props.of.height} />
        </div>
      </div>
    </Dialog>
  );
}
