// The Options for new levels (options.ts): the size, the cells and the special things they may have. Nothing counts until
// Save; closing changes nothing. On wide screens in two columns, so nothing has to scroll.
import { createEffect, createMemo, createSignal, For, onCleanup, Show, type JSX } from 'solid-js';
import { Icon } from '../Icon';
import { layout } from '../layout';
import { Button } from '../ui/Button';
import { Choice } from '../ui/Choice';
import { Dialog } from '../ui/Dialog';
import { RangeBar, rangeName } from '../ui/RangeBar';
import { t } from './endless-strings';
import type { EndlessOptions } from './options';
import './options-dialog.css';

export type Thing = { id: string; name: string };
/** What a game's Options hold. */
export type OptionsOf = {
  /** the special things a level may have, by what the game calls them; `note`: a line below when a choice needs one */
  features: { title: string; items: Thing[]; note?: (o: EndlessOptions) => string | undefined };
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

/** A thing to switch on and off, by its picture. `last`: the one that has to stay on. */
const Tile = (props: { thing: Thing; picture?: string; on: boolean; last?: boolean; onClick: () => void }) => (
  <button type="button" role="checkbox" class="ui-option" aria-checked={props.on ? 'true' : 'false'} aria-disabled={props.last ? 'true' : undefined}
    data-sfx={props.last ? 'none' : 'toggle'} onClick={() => { if (!props.last) props.onClick(); }}>
    <span class="ui-option-picture"><Show when={props.picture}>{(src) => <img src={src()} alt="" draggable={false} />}</Show></span>
    <span class="ui-option-name">{props.thing.name}</span>
    <Show when={props.on}><span class="ui-option-tick"><Icon name="check" class="ui-i" /></span></Show>
  </button>
);

/** `hint`: what the chosen difficulty means for the choice (Hive's Extreme). */
export function OptionsDialog(props: { of: OptionsOf; value: EndlessOptions; start: EndlessOptions; hint?: string; onSave: (o: EndlessOptions) => void; onClose: () => void }) {
  const [draft, setDraft] = createSignal(props.value);
  const set = (x: Partial<EndlessOptions>) => setDraft({ ...draft(), ...x });
  const items = () => props.of.features.items, all = () => items().map((x) => x.id);
  const mix = () => draft().mode === 'mix';
  const on = (id: string) => (mix() ? !draft().off.includes(id) : draft().pick.includes(id));
  const count = () => all().filter(on).length;
  /** These are on, the others off, in the way that is open; the other way keeps its own. */
  const turn = (ids: string[]) => set(mix() ? { off: all().filter((f) => !ids.includes(f)) } : { pick: ids });
  const toggle = (id: string) => turn(all().filter((f) => (f === id ? !on(f) : on(f))));
  const cells = () => draft().tilings ?? [];
  const toggleCell = (id: string) => set({ tilings: props.of.cells!.map((x) => x.id).filter((c) => (c === id ? !cells().includes(c) : cells().includes(c))) });

  // the dialog is there at once, its pictures follow: the first time they have to be drawn
  const [shown, setShown] = createSignal(false);
  createEffect(() => { const frame = requestAnimationFrame(() => setShown(true)); onCleanup(() => cancelAnimationFrame(frame)); });
  const pictures = createMemo<Record<string, string>>(() => (shown() ? props.of.pictures() : {}));

  // two parts beside each other where there is something to stand beside the things
  const two = () => !!(props.of.sizes || props.of.cells) && layout() !== 'phone' && layout() !== 'tablet';
  const cols = () => (props.of.cells || layout() === 'phone' || layout() === 'phone-side' ? 4 : 5);
  const width = () => (!two() ? 510 : props.of.cells ? 780 : 850);
  const said = () => {
    const k = count(), n = all().length;
    if (!mix()) return k ? t('picked', { n: k }) : t('picked0');
    return k === n ? t('allOn', { n }) : k ? t('someOn', { k, n }) : t('noneOn');
  };
  const Way = (): JSX.Element => (
    <div class="ui-options-part">
      <h3>{props.of.features.title}</h3>
      <Choice<'mix' | 'pick'> label={t('how')} wide gold value={draft().mode} onChange={(mode) => set({ mode })}
        options={[{ id: 'mix', name: t('mix'), icon: 'shuffle' }, { id: 'pick', name: t('pick'), icon: 'check' }]} />
      <p>{t(mix() ? 'mixText' : 'pickText')}</p>
      <Show when={props.hint}><p class="ui-options-hint"><Icon name="flame" class="ui-i" /><span>{props.hint}</span></p></Show>
    </div>
  );
  return (
    <Dialog class={`ui-options ${two() ? 'ui-options-two' : ''}`} label={t('title')} title={t('title')} text="start" width={width()} onClose={props.onClose}
      actions={<>
        <Button icon="rotate-ccw" onClick={() => setDraft(props.start)}>{t('reset')}</Button>
        <Button icon="check" kind="gold" onClick={() => props.onSave(draft())}>{t('save')}</Button>
      </>}>
      <div class="ui-options-body">
        <Show when={props.of.sizes || props.of.cells}>
          <div class="ui-options-side">
            <Show when={props.of.cells}>{(list) => (
              <div class="ui-options-part" role="group" aria-label={t('cells')}>
                <div class="ui-options-head"><h3>{t('cells')}</h3><span>{t('oneCell')}</span></div>
                <div class="ui-options-grid ui-options-cells" style={{ '--picture': `${props.of.cellHeight ?? 52}px` }}>
                  <For each={list()}>{(c) => <Tile thing={c} picture={pictures()[c.id]} on={cells().includes(c.id)} last={cells().length === 1 && cells()[0] === c.id} onClick={() => toggleCell(c.id)} />}</For>
                </div>
              </div>
            )}</Show>
            <Show when={props.of.sizes}>{(sizes) => (
              <RangeBar label={t('size')} fromLabel={t('smallest')} toLabel={t('largest')} stops={stopsOf(sizes())} value={draft().size!} whole={t('any')} names onChange={(size) => set({ size })} />
            )}</Show>
            <Show when={!props.of.cells}><Way /></Show>
          </div>
        </Show>
        <div class="ui-options-side">
          <Show when={props.of.cells || !props.of.sizes}><Way /></Show>
          <div class="ui-options-part ui-options-things" role="group" aria-label={props.of.features.title}>
            <div class="ui-options-head">
              <strong role="status">{said()}</strong>
              <span class="ui-options-all">
                <Button kind="quiet" sfx="toggle" onClick={() => turn(all())}>{t('all')}</Button><Button kind="quiet" sfx="toggle" onClick={() => turn([])}>{t('none')}</Button>
              </span>
            </div>
            <div class="ui-options-grid" style={{ '--cols': cols(), '--picture': `${props.of.height ?? 42}px` }}>
              <For each={items()}>{(x) => <Tile thing={x} picture={pictures()[x.id]} on={on(x.id)} onClick={() => toggle(x.id)} />}</For>
            </div>
            <Show when={props.of.features.note?.(draft())}>{(note) => <p>{note()}</p>}</Show>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
