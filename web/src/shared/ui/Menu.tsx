// A menu at the button that opened it: below it, above where there is no room. For rarely used things (More), for a
// choice from many (sorting) and, with role="dialog", for a few settings at a button (a filter).
import { createContext, createSignal, onCleanup, onMount, Show, useContext, type JSX } from 'solid-js';
import { A } from '@solidjs/router';
import { Portal } from 'solid-js/web';
import { Icon } from '../Icon';
import { useOverlay } from './overlay';
import { stepTo } from './Choice';
import './base.css';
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

type MenuProps = { anchor: HTMLElement; label: string; role?: 'menu' | 'dialog'; width?: number; onClose: () => void; children: JSX.Element };

function Body(props: MenuProps) {
  let el!: HTMLDivElement;
  const [at, setAt] = createSignal<{ left: number; top: number; above: boolean }>();
  const place = () => setAt(placeMenu(props.anchor.getBoundingClientRect(), { width: el.offsetWidth, height: el.offsetHeight }, { width: innerWidth, height: innerHeight }));
  onMount(() => { place(); addEventListener('resize', place); onCleanup(() => removeEventListener('resize', place)); });
  useOverlay({ el: () => el, opener: () => props.anchor, onClose: () => props.onClose(), tapOutside: true, focus: 'first' });
  const key = (e: KeyboardEvent) => {
    const items = [...el.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled), [role="menuitemradio"]')];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const to = i < 0 || e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? null : stepTo(e.key, i, items.length);
    if (to !== null) { e.preventDefault(); items[to].focus(); }
  };
  return (
    <div class="ui-menu" ref={el} role={props.role ?? 'menu'} aria-label={props.label} tabIndex={-1} onKeyDown={key} classList={{ 'ui-menu-above': at()?.above }}
      style={{ left: `${at()?.left ?? 0}px`, top: `${at()?.top ?? 0}px`, width: props.width ? `${props.width}px` : undefined }}>
      <Close.Provider value={() => props.onClose()}>{props.children}</Close.Provider>
    </div>
  );
}
export const Menu = (props: MenuProps) => <Portal><Body {...props} /></Portal>;

/** One thing in a menu; choosing it closes the menu. `hint`: small, at the right (a key, a number); `checked`: one of a choice. */
export function MenuItem(props: { icon?: string; children: JSX.Element; hint?: string; red?: boolean; disabled?: boolean; checked?: boolean; href?: string; state?: unknown; sfx?: string; onClick?: () => void }) {
  const close = useContext(Close);
  const pick = () => { const act = props.onClick; close(); act?.(); }; // closed first: the focus is back before the next thing opens
  const cls = () => `ui-menu-item ${props.red ? 'ui-menu-red' : ''}`.trim();
  const inside = () => (
    <>
      <Show when={props.icon}>{(n) => <Icon name={n()} class="ui-i" />}</Show>
      <span class="ui-menu-text">{props.children}</span>
      <Show when={props.hint}><span class="ui-menu-hint">{props.hint}</span></Show>
    </>
  );
  return (
    <Show when={props.href !== undefined} fallback={
      <button type="button" class={cls()} role={props.checked === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={props.checked} disabled={props.disabled} data-sfx={props.sfx} onClick={pick}>{inside()}</button>
    }>
      <A class={cls()} role="menuitem" href={props.href!} state={props.state} data-sfx={props.sfx} onClick={() => close()}>{inside()}</A>
    </Show>
  );
}

/** A line between two groups of a menu. */
export const MenuLine = () => <div class="ui-menu-line" role="separator" />;
