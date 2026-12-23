// The frame of a page that is not a board: the way back, the title, its tabs and More, in the place each layout has for
// them (docs/ui-style.md). Its parts are the same elements in every layout and only the style sheet moves them, so a
// device that is turned keeps everything as it is.
import { children, createEffect, createSignal, For, onCleanup, onMount, Show, type JSX } from 'solid-js';
import type { BackTo } from '../BackLink';
import { Icon } from '../Icon';
import { createI18n } from '../i18n';
import { layout, type Layout } from '../layout';
import { Button } from '../ui/Button';
import { stepTo } from '../ui/Choice';
import { fitScale } from '../ui/FixedValue';
import { Menu, MenuItem } from '../ui/Menu';
import { filled } from '../slot';
import { BackButton } from './BackButton';
import { HolidayTop } from './HolidayEdge';
import '../ui/base.css';
import './page-frame.css';

const { t } = createI18n({ en: { more: 'More' }, de: { more: 'Mehr' } });

/** `name`: may hold soft hyphens (\u00AD), where it is parted when it needs two lines. `dot`: something waits there, said in words (it is shown as a dot). */
export type PageTab = { id: string; name: string; icon: string; dot?: string };
export type MoreItem = { icon: string; name: string; onClick?: () => void; href?: string; state?: unknown; sfx?: string };

const PLACE: Record<Layout, 'bottom' | 'left' | 'bar'> = { phone: 'bottom', tablet: 'bottom', 'phone-side': 'left', 'tablet-side': 'bar', desktop: 'bar' };

/** How large a tab's name is written: 13 px, less for a name too wide for its tab, 11 px and on two lines at the least. */
export function nameSize(box: number, text: number): { px: number; wrap: boolean } {
  const px = 13 * fitScale(box, text);
  return px < 11 ? { px: 11, wrap: true } : { px, wrap: false };
}

/** The least of the levels 0 to 3 of a tight bar that `fits`: closer tabs, then no name at the way back, then smaller tab names. */
export function tighten(fits: (level: number) => boolean): number {
  let level = 0;
  while (level < 3 && !fits(level)) level++;
  return level;
}

const plain = (name: string) => name.replace(/\u00AD/g, '');

function Tabs(props: { label: string; tabs: PageTab[]; tab: string; onTab: (id: string) => void }) {
  let nav!: HTMLDivElement;
  const place = () => PLACE[layout()];
  const fit = () => {
    const names = [...nav.querySelectorAll<HTMLElement>('.ui-tab-name')];
    nav.style.removeProperty('--name');
    nav.classList.remove('ui-tabs-wrap');
    const bar = nav.closest<HTMLElement>('.ui-bar'), title = bar?.querySelector('.ui-title > span');
    if (bar) delete bar.dataset.tight;
    if (place() === 'bar') {
      if (bar && title) tighten((level) => { bar.dataset.tight = `${level}`; return title.scrollWidth <= title.clientWidth; });
      return;
    }
    const all = names.map((n) => nameSize(n.parentElement!.clientWidth - 4, n.scrollWidth)); // all alike: the smallest one needed
    nav.style.setProperty('--name', `${Math.min(13, ...all.map((n) => n.px))}px`);
    nav.classList.toggle('ui-tabs-wrap', all.some((n) => n.wrap));
  };
  onMount(() => {
    if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
    const ro = new ResizeObserver(fit);
    ro.observe(nav);
    if (nav.parentElement) ro.observe(nav.parentElement);
    onCleanup(() => ro.disconnect());
  });
  createEffect(() => { place(); props.tabs.length; queueMicrotask(fit); });
  const go = (id: string) => { if (id !== props.tab) { props.onTab(id); scrollTo(0, 0); } };
  const key = (e: KeyboardEvent, i: number) => {
    const to = stepTo(e.key, i, props.tabs.length);
    if (to === null) return;
    e.preventDefault();
    go(props.tabs[to].id);
    (nav.children[to] as HTMLElement).focus();
  };
  return (
    <div class="ui-tabs" role="tablist" aria-label={props.label} data-place={place()} ref={nav}>
      <For each={props.tabs}>
        {(x, i) => (
          <button type="button" role="tab" class="ui-tab" id={`tab-${x.id}`} aria-selected={props.tab === x.id ? 'true' : 'false'} tabIndex={props.tab === x.id ? 0 : -1}
            aria-label={x.dot ? `${plain(x.name)}, ${x.dot}` : plain(x.name)} title={x.dot} onClick={() => go(x.id)} onKeyDown={(e) => key(e, i())}>
            <span class="ui-tab-icon"><Icon name={x.icon} class="ui-i" /><Show when={x.dot}><i class="ui-tab-dot" /></Show></span>
            <span class="ui-tab-name">{x.name}</span>
          </button>
        )}
      </For>
    </div>
  );
}

/**
 * `mark`: a small sign at the title (Beta); `corner`: buttons before More; `aside`: what comes first on the page (what to
 * play next), beside the rest on wide screens and above it elsewhere.
 */
export function PageFrame(props: {
  title: string; mark?: string; back?: BackTo;
  tabs?: PageTab[]; tab?: string; onTab?: (id: string) => void;
  more?: MoreItem[]; corner?: JSX.Element; aside?: JSX.Element; class?: string; children: JSX.Element;
}) {
  const [menu, setMenu] = createSignal<HTMLElement | null>(null);
  const small = () => layout() === 'phone' || layout() === 'phone-side';
  const tabs = () => (props.tabs && props.tabs.length > 1 ? props.tabs : undefined);
  const aside = children(() => props.aside);
  const open = () => tabs()?.find((x) => x.id === props.tab);
  return (
    <main class={`ui-page ${tabs() ? 'ui-page-tabbed' : ''} ${props.class ?? ''}`.replace(/\s+/g, ' ').trim()}>
      <header class="ui-bar">
        <HolidayTop />
        <div class="ui-bar-start">
          <Show when={props.back}>{(b) => <BackButton {...b()} />}</Show>
          <h1 class="ui-title"><span>{props.title}</span><Show when={props.mark}><small class="ui-mark">{props.mark}</small></Show></h1>
        </div>
        <Show when={tabs()}>{(x) => <Tabs label={props.title} tabs={x()} tab={props.tab!} onTab={(id) => props.onTab?.(id)} />}</Show>
        <div class="ui-bar-end">
          {props.corner}
          <Show when={props.more?.length}>
            <Button class="ui-more" icon="menu" shape={small() ? 'round' : 'pill'} label={t('more')} popup="menu" expanded={!!menu()} sfx={menu() ? 'close' : 'open'}
              onClick={(e) => { const b = e.currentTarget as HTMLElement; setMenu(menu() ? null : b); }}>{small() ? undefined : t('more')}</Button>
          </Show>
        </div>
      </header>
      <div class="ui-page-body" classList={{ 'ui-page-two': filled(aside.toArray()) }} role={open() ? 'tabpanel' : undefined} aria-label={open() && plain(open()!.name)}>
        <Show when={filled(aside.toArray())}><div class="ui-page-aside">{aside()}</div></Show>
        <div class="ui-page-main">{props.children}</div>
      </div>
      <Show when={menu()}>{(anchor) => (
        <Menu anchor={anchor()} label={t('more')} width={250} onClose={() => setMenu(null)}>
          <For each={props.more}>{(m) => <MenuItem icon={m.icon} href={m.href} state={m.state} sfx={m.sfx} onClick={m.onClick}>{m.name}</MenuItem>}</For>
        </Menu>
      )}</Show>
    </main>
  );
}
