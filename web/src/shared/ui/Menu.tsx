// A menu at the button that opened it: below it, above where there is no room. For rarely used things (More), for a
// choice from many (sorting) and, with role="dialog", for a few settings at a button (a filter).
import { createContext, createSignal, onCleanup, onMount, Show, useContext, type JSX } from 'solid-js';
import { Portal } from 'solid-js/web';
import { Button } from './Button';
import { dismiss, useOverlay } from './overlay';
import { stepTo } from './Choice';
import './menu.css';

type Size = { width: number; height: number };
const GAP = 12; // px: to its button and to the window's edge

/** Where a menu goes: its right edge at the button's, below or else above it, always inside the window. */
export function placeMenu(anchor: DOMRect, menu: Size, win: Size): { left: number; top: number; above: boolean } {
  const inside = (v: number, size: number, room: number) => Math.max(GAP, Math.min(v, room - size - GAP));
  const below = anchor.bottom + GAP, over = anchor.top - GAP - menu.height;
  const above = below + menu.height + GAP > win.height && over >= GAP;
  return { left: inside(anchor.right - menu.width, menu.width, win.width), top: inside(above ? over : below, menu.height, win.height), above };
}

const Close = createContext<() => void>(() => {});

type MenuProps = { anchor: HTMLElement; label: string; class?: string; role?: 'menu' | 'dialog'; width?: number; onClose: () => void; children: JSX.Element };

function Body(props: MenuProps) {
  let el!: HTMLDivElement;
  const [at, setAt] = createSignal<{ left: number; top: number; above: boolean }>();
  const place = () => setAt(placeMenu(props.anchor.getBoundingClientRect(), { width: el.offsetWidth, height: el.offsetHeight }, { width: innerWidth, height: innerHeight }));
  onMount(() => {
    place();
    // it stays at its button when the page moves under it
    addEventListener('resize', place); addEventListener('scroll', place, true);
    // and when what is in it grows
    const ro = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place);
    ro?.observe(el);
    onCleanup(() => { ro?.disconnect(); removeEventListener('resize', place); removeEventListener('scroll', place, true); });
  });
  const overlay = { el: () => el, opener: () => props.anchor, onClose: () => props.onClose(), focus: 'first' as const };
  useOverlay(overlay);
  const key = (e: KeyboardEvent) => {
    const items = [...el.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled), [role="menuitemradio"]')];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const to = i < 0 || e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? null : stepTo(e.key, i, items.length);
    if (to !== null) { e.preventDefault(); items[to].focus(); }
  };
  const tip = () => { const r = props.anchor.getBoundingClientRect(); return Math.max(22, Math.min(r.left + r.width / 2 - (at()?.left ?? 0), (el?.offsetWidth ?? 0) - 22)); };
  return (
    <>
      <div class="ui-menu-veil" onClick={() => dismiss(overlay)} />
      <div class={`ui-menu ${at()?.above ? 'ui-menu-above' : ''} ${props.class ?? ''}`.replace(/\s+/g, ' ').trim()} ref={el} role={props.role ?? 'menu'} aria-label={props.label} tabIndex={-1} onKeyDown={key}
        style={{ left: `${at()?.left ?? 0}px`, top: `${at()?.top ?? 0}px`, width: props.width ? `${props.width}px` : undefined, '--tip': `${at() ? tip() : 0}px` }}>
        <span class="ui-menu-tip" aria-hidden="true" />
        <div class="ui-menu-in"><Close.Provider value={() => props.onClose()}>{props.children}</Close.Provider></div>
      </div>
    </>
  );
}
export const Menu = (props: MenuProps) => <Portal><Body {...props} /></Portal>;

/** One thing in a menu; choosing it closes the menu. `hint`: small, behind it (a key, a number); `checked`: one of a choice. */
export function MenuItem(props: { icon?: string; children: JSX.Element; hint?: string; red?: boolean; disabled?: boolean; checked?: boolean; href?: string; state?: unknown; sfx?: string; onClick?: () => void }) {
  const close = useContext(Close);
  const pick = () => { const act = props.onClick; close(); act?.(); }; // closed first: the focus is back before the next thing opens
  return (
    <Button class={`ui-menu-item ${props.red ? 'ui-menu-red' : ''}`.trim()} role={props.checked === undefined ? 'menuitem' : 'menuitemradio'} checked={props.checked}
      icon={props.icon} disabled={props.disabled} href={props.href} state={props.state} sfx={props.sfx} onClick={props.href === undefined ? pick : close}>
      {props.children}<Show when={props.hint}> <span class="ui-menu-hint">{props.hint}</span></Show>
    </Button>
  );
}

/** A line between two groups of a menu. */
export const MenuLine = () => <div class="ui-menu-line" role="separator" />;
