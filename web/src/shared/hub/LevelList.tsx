// A list of level tiles: the filter over it, which stays in sight while the list scrolls, how many are solved, and, when
// it has a next level, a button that scrolls there while that is out of sight.
import { createEffect, createSignal, For, on, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { calm } from '../motion';
import { Icon } from '../Icon';
import { layout } from '../layout';
import { filterText, type FilterMode } from '../LevelFilters';
import { Button } from '../ui/Button';
import { Menu, MenuItem } from '../ui/Menu';
import { Pim } from '../ui/Pim';
import { StateCard } from '../ui/StateCard';
import { VirtualGrid, type GridPlace } from '../VirtualGrid';
import type { AnyLevel, Hub } from './game';
import { count, t } from './strings';
import './level-list.css';

const ICONS: [FilterMode, string][] = [['all', 'layout-grid'], ['stars', 'star'], ['flawless', 'badge-check'], ['optimal', 'badge-star']];

/** One button that names what the list shows; its menu says what every choice shows and how many levels that is. `every`: the line for all of them. */
export function LevelFilter(props: { hub: Hub; levels: AnyLevel[]; every: string }) {
  const [open, setOpen] = createSignal<HTMLElement | null>(null);
  let button!: HTMLElement;
  const filters = () => props.hub.filters, now = () => filters().state.show;
  const name = (m: FilterMode) => (m === 'optimal' ? props.hub.game.badges.notSecond : m === 'flawless' ? props.hub.game.badges.notFirst : filterText(m));
  const why = (m: FilterMode) => { const b = props.hub.game.badges; return m === 'all' ? props.every : m === 'stars' ? b.whyStars ?? filterText('starsWhy') : m === 'flawless' ? b.whyFirst : b.whySecond; };
  return (
    <>
      <Button class={`ui-filter ${filters().active() ? 'ui-filter-on' : ''}`.trim()} ref={(el) => (button = el)} icon={ICONS.find(([m]) => m === now())![1]} popup="menu" expanded={!!open()} sfx="open"
        label={`${filterText('filters')}: ${name(now())}`} onClick={() => setOpen(open() ? null : button)}>
        <span>{name(now())}</span><Icon name="chevron-down" class="ui-i" />
      </Button>
      <Show when={open()}>
        {(anchor) => (
          <Menu anchor={anchor()} label={filterText('filters')} class="ui-filter-menu" width={320} onClose={() => setOpen(null)}>
            <For each={ICONS}>{([m, icon]) => (
              <MenuItem icon={icon} checked={m === now()} hint={count(props.levels.filter((l) => filters().passes(l, m)).length)} onClick={() => filters().pick(m)}>
                <span class="ui-filter-what"><strong>{name(m)}</strong> <small>{why(m)}</small></span>
              </MenuItem>
            )}</For>
          </Menu>
        )}
      </Show>
    </>
  );
}

export type Item = { level: AnyLevel; i: number };

/**
 * `all`, `every`: for the filter; `next`: the place in the whole list of the level to play next; `split`: the first so many are an introduction, a line ends it.
 * `head`: what stands beside the filter (the count); `openAtNext`: starts there when the list stands beside the page's first card.
 */
export function LevelList(props: { hub: Hub; all: AnyLevel[]; every: string; items: Item[]; next?: number; split?: { until: number; text: string }; head: JSX.Element; title?: string; openAtNext?: boolean; children: (x: Item) => JSX.Element }) {
  let head!: HTMLDivElement, list!: HTMLElement;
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
    const h = head.getBoundingClientRect();
    const under = !wide() && h.bottom > f.bottom - 84 && h.top < f.bottom; // where the button would lie on the filter
    setAway(!s || under ? null : s.top + s.height / 2 < f.top ? 'up' : s.top + s.height / 2 > f.bottom ? 'down' : null);
  };
  /** Scrolls it to the middle, or to the third row: the list then starts with a whole one. */
  const reach = (behavior: ScrollBehavior, third = false) => {
    const s = spot(), f = free();
    if (s) scrollBy({ top: s.top - f.top - (third ? 2 * s.row : (f.bottom - f.top - s.height) / 2), behavior });
  };
  /** Another filter: where the page is scrolled into the list, that starts at its top again, and the filter stays where it is on the screen. */
  createEffect(on(() => props.hub.filters.state.show, () => {
    const top = list.getBoundingClientRect().top - (head.offsetHeight ? parseFloat(getComputedStyle(head).top) || 0 : free().top + 8);
    if (top < 0) scrollBy({ top, behavior: 'instant' });
  }, { defer: true }));
  onMount(() => {
    let frame = 0;
    const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(look); };
    addEventListener('scroll', soon, { passive: true });
    addEventListener('resize', soon);
    const ro = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(soon); // a card that comes later moves the list down
    ro?.observe(document.body);
    createEffect(on(() => [props.items, props.next, layout()], soon));
    if (props.openAtNext && wide() && !props.hub.returned) requestAnimationFrame(() => requestAnimationFrame(() => { if (at() >= 10) reach('auto', true); }));
    onCleanup(() => { cancelAnimationFrame(frame); ro?.disconnect(); removeEventListener('scroll', soon); removeEventListener('resize', soon); });
  });
  const Grid = (p: { items: Item[]; n: number; id?: string }) => <VirtualGrid id={p.id} class="ui-levels" items={p.items} place={(f) => { places[p.n] = f; }}>{props.children}</VirtualGrid>;
  return (
    <section class="ui-list" classList={{ 'ui-list-some': props.hub.filters.active() }} ref={list} aria-label={props.title ?? t('levels')}>
      <div class="ui-list-head" classList={{ 'ui-list-stuck': stuck() }} ref={head}>
        <Show when={props.title}><h2>{props.title}</h2></Show>
        <Show when={layout() !== 'phone-side'}><LevelFilter hub={props.hub} levels={props.all} every={props.every} /></Show>
        <span class="ui-list-count">{props.head}</span>
      </div>
      <Show when={props.items.length} fallback={
        <Show when={props.hub.filters.active()}><StateCard mood="happy" title={t('noMatch')} text={t(props.all.some((l) => props.hub.game.done(l)) ? 'noMatchText' : 'noneSolved')} action={{ name: t('showAll'), icon: 'layout-grid', kind: 'raised', onClick: () => props.hub.filters.pick('all') }} /></Show>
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
