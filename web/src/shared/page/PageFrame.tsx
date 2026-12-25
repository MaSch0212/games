// The frame of a page that is not a board: the way back, the title, its tabs and More, in the place each layout has for
// them (docs/ui-style.md). Its parts are the same elements in every layout and only the style sheet moves them, so a
// device that is turned keeps everything as it is.
import { Dynamic, Portal } from 'solid-js/web';
import { children, createEffect, createSignal, For, Index, onCleanup, onMount, Show, type JSX } from 'solid-js';
import type { BackTo } from '../back';
import { Icon } from '../Icon';
import { createI18n } from '../i18n';
import { layout, type Layout } from '../layout';
import { Button } from '../ui/Button';
import { stepTo } from '../ui/Choice';
import { slides } from '../ui/slide';
import { fitText, tighten } from '../ui/FixedValue';
import { Menu, MenuItem } from '../ui/Menu';
import { dismiss, useOverlay } from '../ui/overlay';
import { filled } from '../slot';
import { BackButton } from './BackButton';
import { HolidayFoot, HolidayTop } from './HolidayEdge';
import '../ui/base.css';
import '../ui/veil.css';
import './page-frame.css';

const { t } = createI18n({ en: { more: 'More', close: 'Close' }, de: { more: 'Mehr', close: 'Schließen' } });

/** `name`: may hold soft hyphens (\u00AD), where it is parted when it needs two lines. `dot`: something waits there, said in words (it is shown as a dot). */
export type PageTab = { id: string; name: string; icon: string; dot?: string };
export type MoreItem = { icon: string; name: string; onClick?: () => void; href?: string; state?: unknown; sfx?: string };

const PLACE: Record<Layout, 'bottom' | 'left' | 'bar'> = { phone: 'bottom', tablet: 'bottom', 'phone-side': 'left', 'tablet-side': 'bar', desktop: 'bar' };

/** Where the tabs stand; over an upright tablet's level the dialog has its own bar for them. */
const placeOf = (over: boolean) => (over && layout() === 'tablet' ? 'bar' : PLACE[layout()]);
/** A picker needs no rail of its own on a phone on its side: it is one button or two, and the bar has room for them. */
const pickPlace = (over: boolean) => { const place = placeOf(over); return place === 'left' ? 'bar' : place; };

/** How large a tab's name is written: 13 px, less for a name too wide for its tab, 11 px and on two lines at the least. */
export function nameSize(box: number, text: number): { px: number; wrap: boolean } {
  const { px, lines } = fitText(box, text, 13, 11);
  return { px, wrap: lines === 2 };
}

const plain = (name: string) => name.replace(/\u00AD/g, '');

function Tabs(props: { label: string; tabs: PageTab[]; tab: string; onTab: (id: string) => void; over?: boolean }) {
  let nav!: HTMLDivElement;
  const place = () => placeOf(!!props.over);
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
  slides(() => nav, () => props.tab, '[aria-selected="true"]');
  const go = (id: string) => { if (id !== props.tab) { props.onTab(id); (nav.closest('.ui-page-over') ?? window).scrollTo(0, 0); } };
  const key = (e: KeyboardEvent, i: number) => {
    const to = stepTo(e.key, i, props.tabs.length);
    if (to === null) return;
    e.preventDefault();
    go(props.tabs[to].id);
    (nav.children[to] as HTMLElement).focus();
  };
  return (
    <div class="ui-tabs" role="tablist" aria-label={props.label} data-place={place()} ref={nav}>
      {/* by place: a dot that goes must not make the buttons anew, the highlight is on its way to one */}
      <Index each={props.tabs}>
        {(x, i) => (
          <button type="button" role="tab" class="ui-tab" id={`tab-${x().id}`} aria-selected={props.tab === x().id ? 'true' : 'false'} tabIndex={props.tab === x().id ? 0 : -1}
            aria-label={x().dot ? `${plain(x().name)}, ${x().dot}` : plain(x().name)} title={x().dot} onClick={() => go(x().id)} onKeyDown={(e) => key(e, i)}>
            <span class="ui-tab-icon"><Icon name={x().icon} class="ui-i" /><Show when={x().dot}><i class="ui-tab-dot" /></Show></span>
            <span class="ui-tab-name">{x().name}</span>
          </button>
        )}
      </Index>
      <Show when={place() === 'bottom' && !props.over}><HolidayFoot /></Show>
    </div>
  );
}

/**
 * `icon`: before the title (the home page); `mark`: a small sign at it (Beta); `picker`: in place of the tabs, one or two buttons that open what there is to choose from (GamePicker); `corner`: buttons before More; `aside`: what comes first on the page (what to
 * play next), beside the rest on wide screens and above it elsewhere. `over`: it lies over a level instead of being the
 * page, and this closes it: a dialog that fills a phone, always of the same size elsewhere.
 */
export function PageFrame(props: PageFrameProps) {
  return <Show when={props.over} fallback={<Frame {...props} />}>{(close) => <Portal><Over label={props.title} onClose={() => close()()}><Frame {...props} /></Over></Portal>}</Show>;
}

function Over(props: { label: string; onClose: () => void; children: JSX.Element }) {
  let el!: HTMLDivElement;
  const overlay = { el: () => el, onClose: () => props.onClose(), modal: true };
  useOverlay(overlay);
  return (
    <>
      <div class="ui-veil" onClick={() => dismiss(overlay)} />
      <div class="ui-page-over" role="dialog" aria-modal="true" aria-label={props.label} tabIndex={-1} ref={el}>{props.children}</div>
    </>
  );
}

type PageFrameProps = {
  title: string; icon?: string; mark?: string; back?: BackTo;
  tabs?: PageTab[]; tab?: string; onTab?: (id: string) => void; picker?: JSX.Element;
  more?: MoreItem[]; corner?: JSX.Element; aside?: JSX.Element; class?: string; over?: () => void; children: JSX.Element;
};

function Frame(props: PageFrameProps) {
  const [menu, setMenu] = createSignal<HTMLElement | null>(null);
  const small = () => layout() === 'phone' || layout() === 'phone-side';
  const picker = children(() => props.picker), picks = () => filled(picker.toArray());
  const tabs = () => (!picks() && props.tabs && props.tabs.length > 1 ? props.tabs : undefined);
  /** The rows at the bottom, the rail and the second row of the bar take room from the page; a picker does only at the bottom. */
  const tabbed = () => (picks() ? pickPlace(!!props.over) === 'bottom' : !!tabs());
  const aside = children(() => props.aside);
  const open = () => tabs()?.find((x) => x.id === props.tab);
  let title!: HTMLHeadingElement;
  /** On a phone the title gets smaller until its longest word has room beside the buttons; larger bars are `tighten`ed instead. */
  const fitTitle = () => {
    const text = title.querySelector<HTMLElement>(':scope > span')!;
    title.style.removeProperty('font-size');
    delete title.dataset.least;
    if (!small() || text.scrollWidth <= text.clientWidth) return;
    const { px, lines } = fitText(text.clientWidth, text.scrollWidth + 1, parseFloat(getComputedStyle(title).fontSize), 17);
    title.style.fontSize = `${Math.floor(px * 10) / 10}px`;
    if (lines === 2) title.dataset.least = '';
  };
  onMount(() => {
    if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
    const ro = new ResizeObserver(fitTitle);
    ro.observe(title.parentElement!);
    onCleanup(() => ro.disconnect());
  });
  createEffect(() => { layout(); props.title; queueMicrotask(fitTitle); });
  return (
    <Dynamic component={props.over ? 'div' : 'main'} class={`ui-page ${tabbed() ? 'ui-page-tabbed' : ''} ${props.class ?? ''}`.replace(/\s+/g, ' ').trim()}>
      <header class="ui-bar">
        <Show when={!props.over}><HolidayTop /></Show>
        <div class="ui-bar-start">
          <Show when={props.back}>{(b) => <BackButton {...b()} />}</Show>
          <h1 class="ui-title" ref={title}><Show when={props.icon}>{(name) => <Icon name={name()} class="ui-i" />}</Show><span>{props.title}</span><Show when={props.mark}><small class="ui-mark">{props.mark}</small></Show></h1>
        </div>
        <Show when={tabs()}>{(x) => <Tabs label={props.title} tabs={x()} tab={props.tab!} onTab={(id) => props.onTab?.(id)} over={!!props.over} />}</Show>
        <Show when={picks()}>
          <div class="ui-picks" data-place={pickPlace(!!props.over)}>
            {picker()}
            <Show when={pickPlace(!!props.over) === 'bottom' && !props.over}><HolidayFoot /></Show>
          </div>
        </Show>
        <div class="ui-bar-end">
          {props.corner}
          <Show when={props.over}>{(close) => <Button shape="round" icon="x" label={t('close')} sfx="close" onClick={() => close()()} />}</Show>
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
    </Dynamic>
  );
}
