// A list of level tiles: the filter over it, which stays in sight while the list scrolls, how many are solved, and, when
// it has a next level, a button that scrolls there while that is out of sight.
import { createEffect, createSignal, For, on, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { calm } from '../motion';
import { Icon } from '../Icon';
import { layout } from '../layout';
import { filterText, type FilterMode } from '../LevelFilters';
import { Pim } from '../ui/Pim';
import { slides } from '../ui/slide';
import { StateCard } from '../ui/StateCard';
import { VirtualGrid, type GridPlace } from '../VirtualGrid';
import type { AnyLevel, Hub } from './game';
import { t } from './strings';
import './level-list.css';

const ICONS: [FilterMode, string][] = [['all', 'layout-grid'], ['stars', 'star'], ['flawless', 'badge-check'], ['optimal', 'badge-star']];

/** All levels, or only those still without 3 stars or a badge. The chosen one also shows its name when that is "All". */
export function LevelFilter(props: { hub: Hub }) {
  const name = (m: FilterMode) => (m === 'optimal' ? props.hub.game.badges.notSecond : filterText(m));
  let box!: HTMLDivElement;
  slides(() => box, () => props.hub.filters.state.show, '[aria-pressed="true"]');
  return (
    <div class="ui-filter" ref={box} role="group" aria-label={filterText('filters')}>
      <For each={ICONS}>{([m, icon]) => (
        <button type="button" aria-pressed={props.hub.filters.state.show === m ? 'true' : 'false'} aria-label={name(m)} title={name(m)} onClick={() => props.hub.filters.pick(m)}>
          <Icon name={icon} class="ui-i" /><Show when={m === 'all'}><span>{name(m)}</span></Show>
        </button>
      )}</For>
    </div>
  );
}

export type Item = { level: AnyLevel; i: number };

/**
 * `next`: the place in the whole list of the level to play next; `split`: the first so many are an introduction, a line ends it.
 * `head`: what stands beside the filter (the count); `openAtNext`: starts there when the list stands beside the page's first card.
 */
export function LevelList(props: { hub: Hub; items: Item[]; next?: number; split?: { until: number; text: string }; head: JSX.Element; title?: string; openAtNext?: boolean; children: (x: Item) => JSX.Element }) {
  let head!: HTMLDivElement;
  const places: (GridPlace | undefined)[] = [];
  const [stuck, setStuck] = createSignal(false); // the filter's row stays while the list goes by under it
  const [away, setAway] = createSignal<'up' | 'down' | null>(null);
  const wide = () => layout() !== 'phone' && layout() !== 'tablet';
  const cut = () => (props.split && !props.hub.filters.active() ? Math.min(props.split.until, props.items.length) : 0);
  const at = () => (props.next === undefined ? -1 : props.items.findIndex((x) => x.i === props.next));
  /** Where the next level's tile is on the screen, drawn or not. */
  const spot = () => { const i = at(); return i < 0 ? null : cut() && i >= cut() ? places[1]?.(i - cut()) ?? null : places[0]?.(i) ?? null; };
  const free = () => { // the part of the screen the list has to itself
    const bar = document.querySelector('.ui-tabs[data-place="bottom"]')?.getBoundingClientRect().top;
    const own = head.offsetHeight ? head : document.querySelector('.ui-bar'); // a phone on its side has the filter in the bar
    return { top: own?.getBoundingClientRect().bottom ?? 0, bottom: bar ?? innerHeight };
  };
  const look = () => {
    const s = spot(), f = free();
    setStuck(head.getBoundingClientRect().top > head.parentElement!.getBoundingClientRect().top + 1);
    setAway(!s ? null : s.top + s.height / 2 < f.top ? 'up' : s.top + s.height / 2 > f.bottom ? 'down' : null);
  };
  /** Scrolls it to the middle, or to the third row: the list then starts with a whole one. */
  const reach = (behavior: ScrollBehavior, third = false) => {
    const s = spot(), f = free();
    if (s) scrollBy({ top: s.top - f.top - (third ? 2 * s.row : (f.bottom - f.top - s.height) / 2), behavior });
  };
  onMount(() => {
    let frame = 0;
    const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(look); };
    addEventListener('scroll', soon, { passive: true });
    addEventListener('resize', soon);
    createEffect(on(() => [props.items, props.next, layout()], soon));
    if (props.openAtNext && wide() && !props.hub.returned) requestAnimationFrame(() => requestAnimationFrame(() => { if (at() >= 10) reach('auto', true); }));
    onCleanup(() => { cancelAnimationFrame(frame); removeEventListener('scroll', soon); removeEventListener('resize', soon); });
  });
  const Grid = (p: { items: Item[]; n: number; id?: string }) => <VirtualGrid id={p.id} class="ui-levels" items={p.items} place={(f) => { places[p.n] = f; }}>{props.children}</VirtualGrid>;
  return (
    <section class="ui-list" aria-label={props.title ?? t('levels')}>
      <div class="ui-list-head" classList={{ 'ui-list-stuck': stuck() }} ref={head}>
        <Show when={props.title}><h2>{props.title}</h2></Show>
        <Show when={layout() !== 'phone-side'}><LevelFilter hub={props.hub} /></Show>
        <span class="ui-list-count">{props.head}</span>
      </div>
      <Show when={props.items.length} fallback={
        <Show when={props.hub.filters.active()}><StateCard mood="happy" title={t('noMatch')} text={t('noMatchText')} action={{ name: t('showAll'), icon: 'layout-grid', kind: 'raised', onClick: () => props.hub.filters.pick('all') }} /></Show>
      }>
        <Show when={cut()} fallback={<Grid id="level-list" items={props.items} n={0} />}>
          <Grid id="level-list" items={props.items.slice(0, cut())} n={0} />
          <p class="ui-list-line"><span><Icon name="circle-check" class="ui-i" />{props.split!.text}</span></p>
          <Grid items={props.items.slice(cut())} n={1} />
        </Show>
      </Show>
      <Show when={away()}>
        {(way) => (
          <button type="button" class="ui-btn ui-raised ui-pill ui-jump" aria-label={t('toLevel', { n: props.next! + 1 })} onClick={() => reach(calm() ? 'auto' : 'smooth')}>
            <Pim size={34} outfit="worn" /><strong>{t('level', { n: props.next! + 1 })}</strong><Icon name={way() === 'up' ? 'chevron-up' : 'chevron-down'} class="ui-i" />
          </button>
        )}
      </Show>
    </section>
  );
}
