// The special things a new level may have (options.ts): "Surprise me" or "Only my pick", and a tile for each with its
// picture. The Options of an Endless mode and the editors' Generate show the same.
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from 'solid-js';
import { Icon } from '../Icon';
import { layout } from '../layout';
import { Button } from '../ui/Button';
import { Choice } from '../ui/Choice';
import { t } from './endless-strings';
import type { EndlessOptions } from './options';
import './feature-choice.css';

export type Thing = { id: string; name: string };
/** What the game calls them, all of them, and `note`: a line below when a choice needs one. */
export type Features = { title: string; items: Thing[]; note?: (o: EndlessOptions) => string | undefined };
type Props = { of: Features; value: EndlessOptions; onChange: (x: Partial<EndlessOptions>) => void };

/** The pictures by id: the dialog is there at once and they follow, for the first time they have to be drawn. */
export function picturesOf(draw: () => Record<string, string>) {
  const [shown, setShown] = createSignal(false);
  createEffect(() => { const frame = requestAnimationFrame(() => setShown(true)); onCleanup(() => cancelAnimationFrame(frame)); });
  return createMemo<Record<string, string>>(() => (shown() ? draw() : {}));
}

/** A thing to switch on and off, by its picture. `last`: the one that has to stay on. */
export const ThingTile = (props: { thing: Thing; picture?: string; on: boolean; last?: boolean; onClick: () => void }) => (
  <button type="button" role="checkbox" class="ui-option" aria-checked={props.on ? 'true' : 'false'} aria-disabled={props.last ? 'true' : undefined}
    data-sfx={props.last ? 'none' : 'toggle'} onClick={() => { if (!props.last) props.onClick(); }}>
    <span class="ui-option-picture"><Show when={props.picture}>{(src) => <img src={src()} alt="" draggable={false} />}</Show></span>
    <span class="ui-option-name">{props.thing.name}</span>
    <Show when={props.on}><span class="ui-option-tick"><Icon name="check" class="ui-i" /></span></Show>
  </button>
);

/** The way they are chosen. `hint`: what the chosen difficulty means for the choice (Hive's Extreme). */
export function FeatureWay(props: Props & { hint?: string }) {
  return (
    <div class="ui-features-part">
      <h3>{props.of.title}</h3>
      <Choice<'mix' | 'pick'> label={t('how')} wide gold value={props.value.mode} onChange={(mode) => props.onChange({ mode })}
        options={[{ id: 'mix', name: t('mix'), icon: 'shuffle' }, { id: 'pick', name: t('pick'), icon: 'check' }]} />
      <p>{t(props.value.mode === 'mix' ? 'mixText' : 'pickText')}</p>
      <Show when={props.hint}><p class="ui-features-hint"><Icon name="flame" class="ui-i" /><span>{props.hint}</span></p></Show>
    </div>
  );
}

/** How many are on, All and None, and the tiles. `cols`: at most so many in a row (left out: 4 on phones, else 5); `height`: px, the pictures' (42 when left out). */
export function FeatureTiles(props: Props & { pictures: Record<string, string>; cols?: number; height?: number }) {
  const all = () => props.of.items.map((x) => x.id), mix = () => props.value.mode === 'mix';
  const on = (id: string) => (mix() ? !props.value.off.includes(id) : props.value.pick.includes(id));
  /** These are on, the others off, in the way that is open; the other way keeps its own. */
  const turn = (ids: string[]) => props.onChange(mix() ? { off: all().filter((f) => !ids.includes(f)) } : { pick: ids });
  const toggle = (id: string) => turn(all().filter((f) => (f === id ? !on(f) : on(f))));
  const said = () => {
    const k = all().filter(on).length, n = all().length;
    if (!mix()) return k ? t('picked', { n: k }) : t('picked0');
    return k === n ? t('allOn', { n }) : k ? t('someOn', { k, n }) : t('noneOn');
  };
  const cols = () => props.cols ?? (layout() === 'phone' || layout() === 'phone-side' ? 4 : 5);
  return (
    <div class="ui-features-part ui-features-things" role="group" aria-label={props.of.title}>
      <div class="ui-features-head">
        <strong role="status">{said()}</strong>
        <span class="ui-features-all">
          <Button kind="quiet" sfx="toggle" onClick={() => turn(all())}>{t('all')}</Button><Button kind="quiet" sfx="toggle" onClick={() => turn([])}>{t('none')}</Button>
        </span>
      </div>
      <div class="ui-features-grid" style={{ '--cols': cols(), '--picture': `${props.height ?? 42}px` }}>
        <For each={props.of.items}>{(x) => <ThingTile thing={x} picture={props.pictures[x.id]} on={on(x.id)} onClick={() => toggle(x.id)} />}</For>
      </div>
      <Show when={props.of.note?.(props.value)}>{(note) => <p>{note()}</p>}</Show>
    </div>
  );
}
