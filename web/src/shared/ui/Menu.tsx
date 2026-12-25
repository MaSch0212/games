// A menu at the button that opened it: below it, above where there is no room. For rarely used things (More), for a
// choice from many (sorting) and, with role="dialog", for a few settings at a button (a filter).
import { batch, createContext, createEffect, createMemo, createSignal, For, onCleanup, onMount, Show, useContext, type JSX } from 'solid-js';
import { Portal } from 'solid-js/web';
import { layout, playLayout } from '../layout';
import { Button } from './Button';
import { dismiss, useOverlay } from './overlay';
import { stepTo } from './Choice';
import './menu.css';

type Size = { width: number; height: number };
const GAP = 12; // px: to its button and to the window's edge

type Side = 'below' | 'above' | 'left' | 'right';
/** Where a menu goes: its right edge at the button's (or its left one at `start`), below or else above it, or beside it (a phone on its side); always inside the window. Where it fits nowhere, on the side with more room and no higher than that (`height`). */
export function placeMenu(anchor: DOMRect, menu: Size, win: Size, start = anchor.right - menu.width): { left: number; top: number; side: Side; height?: number } {
  const inside = (v: number, size: number, room: number) => Math.max(GAP, Math.min(v, room - size - GAP));
  const below = anchor.bottom + GAP, over = anchor.top - GAP - menu.height, fits = below + menu.height + GAP <= win.height;
  const side: Side = fits ? 'below' : over >= GAP ? 'above' : anchor.left + anchor.width / 2 > win.width / 2 ? 'left' : 'right';
  if (side === 'left' || side === 'right') {
    const left = side === 'left' ? anchor.left - GAP - menu.width : anchor.right + GAP;
    if (left === inside(left, menu.width, win.width)) return { left, top: inside(anchor.top + anchor.height / 2 - menu.height / 2, menu.height, win.height), side };
    const at = inside(start, menu.width, win.width), under = win.height - GAP - below, above = anchor.top - 2 * GAP;
    return under >= above ? { left: at, top: below, side: 'below', height: under } : { left: at, top: GAP, side: 'above', height: above };
  }
  return { left: inside(start, menu.width, win.width), top: side === 'below' ? below : over, side };
}

/** The veil's shape: the whole window but the menu's button (and the edge below it), which stays as bright as it is. */
export function veilAround(b: { left: number; top: number; width: number; height: number }, radius: number, win: Size): string {
  const EDGE = 4, h = b.height + EDGE, r = Math.min(radius, b.width / 2, b.height / 2), arc = (x: number, y: number) => `a${r} ${r} 0 0 1 ${x} ${y}`;
  return `path(evenodd, "M0 0H${win.width}V${win.height}H0Z M${b.left + r} ${b.top}h${b.width - 2 * r}${arc(r, r)}v${h - 2 * r}${arc(-r, r)}h${2 * r - b.width}${arc(-r, -r)}v${2 * r - h}${arc(r, -r)}Z")`;
}

const Close = createContext<() => void>(() => {});

type MenuProps = {
  anchor: HTMLElement; label: string; class?: string; role?: 'menu' | 'dialog'; width?: number;
  /** where its left edge goes, for a wide one; without it the right edges line up */
  start?: (button: DOMRect, width: number) => number;
  /** false: nothing is darkened (over a board); a tap beside it closes it all the same */
  veil?: boolean; onClose: () => void; children: JSX.Element;
};

function Body(props: MenuProps) {
  let el!: HTMLDivElement;
  const [at, setAt] = createSignal<ReturnType<typeof placeMenu>>();
  const [hole, setHole] = createSignal<string>();
  const place = () => {
    const button = props.anchor.getBoundingClientRect(), win = { width: innerWidth, height: innerHeight };
    el.style.maxHeight = ''; // as high as it is by itself
    setAt(placeMenu(button, { width: el.offsetWidth, height: el.offsetHeight }, win, props.start?.(button, el.offsetWidth)));
    el.style.maxHeight = at()?.height ? `${at()!.height}px` : '';
    const corner = getComputedStyle(props.anchor).borderTopLeftRadius;
    setHole(props.veil === false ? undefined : veilAround(button, corner.endsWith('%') ? button.width : parseFloat(corner) || 0, win));
  };
  onMount(() => {
    place();
    // it stays at its button when the page moves under it
    const moved = (e: Event) => { if (!el.contains(e.target as Node)) place(); }; // not when only its own list scrolls
    addEventListener('resize', place); addEventListener('scroll', moved, true);
    // and when what is in it grows
    const ro = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place);
    ro?.observe(el);
    onCleanup(() => { ro?.disconnect(); removeEventListener('resize', place); removeEventListener('scroll', moved, true); });
  });
  // a turned device: its button is elsewhere (once that is drawn; not if the menu has closed until then)
  let open = true;
  onCleanup(() => { open = false; });
  createEffect(() => { layout(); playLayout(); props.anchor; queueMicrotask(() => { if (open) place(); }); });
  const overlay = { el: () => el, opener: () => props.anchor, onClose: () => props.onClose(), focus: 'first' as const };
  useOverlay(overlay);
  const key = (e: KeyboardEvent) => {
    const items = [...el.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled), [role="menuitemradio"]')];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const to = i < 0 || e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? null : stepTo(e.key, i, items.length);
    if (to !== null) { e.preventDefault(); items[to].focus(); }
  };
  /** how far along the edge at its button the tip is */
  const tip = () => {
    const r = props.anchor.getBoundingClientRect(), beside = at()?.side === 'left' || at()?.side === 'right';
    const [to, length] = beside ? [r.top + r.height / 2 - (at()?.top ?? 0), el?.offsetHeight ?? 0] : [r.left + r.width / 2 - (at()?.left ?? 0), el?.offsetWidth ?? 0];
    return Math.max(22, Math.min(to, length - 22));
  };
  return (
    <>
      <div class="ui-menu-veil" classList={{ 'ui-menu-veil-none': props.veil === false }} style={{ 'clip-path': hole() }} onClick={() => dismiss(overlay)} />
      <div class={`ui-menu ${props.class ?? ''}`.trim()} data-side={at()?.side ?? 'below'} ref={el} role={props.role ?? 'menu'} aria-label={props.label} tabIndex={-1} onKeyDown={key}
        style={{ left: `${at()?.left ?? 0}px`, top: `${at()?.top ?? 0}px`, width: props.width ? `${props.width}px` : undefined, '--tip': `${at() ? tip() : 0}px`, '--deep': `${at() ? Math.min(100, Math.round((tip() / ((el?.offsetHeight || 1) * 0.4)) * 100)) : 100}%` }}>
        <span class="ui-menu-tip" aria-hidden="true" />
        <div class="ui-menu-in"><Close.Provider value={() => props.onClose()}>{props.children}</Close.Provider></div>
      </div>
    </>
  );
}
export const Menu = (props: MenuProps) => <Portal><Body {...props} /></Portal>;

/** One thing in a menu; choosing it closes the menu. `hint`: small, behind it (a key, a number); `checked`: one of a choice. */
export function MenuItem(props: { icon?: string; children: JSX.Element; hint?: string; red?: boolean; disabled?: boolean; checked?: boolean; place?: [number, number]; href?: string; state?: unknown; sfx?: string; onClick?: () => void }) {
  const close = useContext(Close);
  const pick = () => { const act = props.onClick; close(); act?.(); }; // closed first: the focus is back before the next thing opens
  return (
    <Button class={`ui-menu-item ${props.red ? 'ui-menu-red' : ''}`.trim()} role={props.checked === undefined ? 'menuitem' : 'menuitemradio'} checked={props.checked} place={props.place}
      icon={props.icon} disabled={props.disabled} href={props.href} state={props.state} sfx={props.sfx} onClick={pick}>
      {props.children}<Show when={props.hint}> <span class="ui-menu-hint">{props.hint}</span></Show>
    </Button>
  );
}

const ROW = 60, MORE = 8; // px: an item and the gap below it (menu.css); how many are drawn beyond those in view
/** Items that grow in number without end (weeks): only those near the ones in view are drawn, and the one with the focus. `place` goes to its MenuItem. */
export function MenuList<T>(props: { each: T[]; children: (item: () => T, place: () => [number, number]) => JSX.Element }) {
  let box!: HTMLDivElement;
  const [from, setFrom] = createSignal(0), [to, setTo] = createSignal(20), [held, setHeld] = createSignal(0);
  const room = () => box.closest<HTMLElement>('.ui-menu-in')!;
  const look = () => {
    const { scrollTop, clientHeight } = room(), focused = box.querySelector<HTMLElement>(':focus'), first = Math.floor(scrollTop / ROW);
    batch(() => { setFrom(Math.max(0, first - MORE)); setTo(first + Math.ceil((clientHeight || 340) / ROW) + MORE); });
    if (focused && document.activeElement !== focused && focused.isConnected) focused.focus({ preventScroll: true }); // moved among the others, it loses it
  };
  onMount(() => {
    const el = room();
    look();
    el.addEventListener('scroll', look, { passive: true });
    onCleanup(() => el.removeEventListener('scroll', look));
  });
  const drawn = createMemo(() => {
    const n = props.each.length, a = Math.min(from(), n), b = Math.min(to(), n), h = held();
    const all = Array.from({ length: b - a }, (_, i) => a + i);
    return h >= n || (h >= a && h < b) ? all : h < a ? [h, ...all] : [...all, h];
  });
  const key = (e: KeyboardEvent) => {
    const at = e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? null : stepTo(e.key, held(), props.each.length);
    if (at === null) return;
    e.preventDefault(); e.stopPropagation(); // the menu's own keys know only what is drawn
    const el = room(), top = at * ROW, bottom = top + ROW + 18;
    if (top < el.scrollTop) el.scrollTop = top; else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight;
    look();
    box.querySelector<HTMLElement>(`[data-at="${at}"] .ui-menu-item`)?.focus({ preventScroll: true });
  };
  return (
    <div class="ui-menu-list" role="none" ref={box} style={{ height: `${props.each.length * ROW - 12}px` }} onKeyDown={key}>
      <For each={drawn()}>
        {(i) => <div class="ui-menu-row" role="none" data-at={i} style={{ top: `${i * ROW}px` }} on:focusin={() => setHeld(i)}>{props.children(() => props.each[i], () => [i + 1, props.each.length])}</div>}
      </For>
    </div>
  );
}

/** A line between two groups of a menu. */
export const MenuLine = () => <div class="ui-menu-line" role="separator" />;
