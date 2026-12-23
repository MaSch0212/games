// What lies over a page: menus, drawers, dialogs. They form a stack, and only the one on top hears Escape and the
// Tab key. Each brings a veil over all that was there before, which takes the tap beside it (`dismiss`). When one closes, the focus goes back to what opened it. A page's own keys must stay quiet
// while `overlayOpen()`, which also counts the dialogs not rebuilt yet (`.overlay`: the first start's sound, What's new, the editors').
import { onCleanup, onMount } from 'solid-js';
import { sfx } from '../audio';

type Overlay = {
  el: () => HTMLElement | undefined;
  /** what opened it: gets the focus back. Default: what had the focus. */
  opener?: () => HTMLElement | undefined;
  /** missing: it stays until its own buttons end it */
  onClose?: () => void;
  /** the page behind is out of reach */
  modal?: boolean;
  /** what gets the focus when it opens: its first button, or itself (a button marked data-autofocus goes first) */
  focus?: 'first' | 'self';
};

const stack: Overlay[] = [];
const oldDialog = () => !!document.querySelector('.overlay');
/** Whether anything lies over the page: its keys do nothing then. */
export const overlayOpen = () => stack.length > 0 || oldDialog();
/** Whether the one on top of everything is this one (a selector), for a key that works in it. */
export const onTop = (which: string) => !oldDialog() && !!stack.at(-1)?.el()?.matches(which);

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])';
const focusable = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => e.tabIndex >= 0 && !e.closest('[hidden]') && e.checkVisibility?.() !== false);

/** Closes one by hand (Escape, the veil, a drag), which sounds like closing. */
export function dismiss(o: Pick<Overlay, 'onClose'>) {
  if (!o.onClose) return;
  sfx('close');
  o.onClose();
}

/** Closes all that can be closed, the top one first and without a sound: a link over them leads to another page. */
export function closeAll() {
  for (const o of [...stack].reverse()) if (stack.includes(o)) o.onClose?.();
}

// A notice (achievements/Toast.tsx) lies over every overlay and stays in reach: its root is a child of <body> with
// `data-ui-above`. It is on no stack: Escape is still the overlay's, and Tab goes on from the overlay into it and back.
const isAbove = (el: HTMLElement) => 'uiAbove' in el.dataset;
const above = () => [...document.body.children].filter((c): c is HTMLElement => c instanceof HTMLElement && isAbove(c));

function key(e: KeyboardEvent) {
  const top = stack.at(-1), el = top?.el();
  if (!top || !el || e.defaultPrevented) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) dismiss(top); // one still held from closing the one above does nothing
  } else if (e.key === 'Tab') {
    const all = [el, ...above()].flatMap(focusable), at = all.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    if (all.length) all[(at < 0 ? (e.shiftKey ? all.length - 1 : 0) : at + (e.shiftKey ? all.length - 1 : 1)) % all.length].focus();
  }
}

/** Puts the page out of reach while something modal is open, except what lies over it (and a notice over all). */
function settle() {
  const from = stack.findLastIndex((o) => o.modal);
  const free = from < 0 ? [] : stack.slice(from).map((o) => o.el());
  for (const c of document.body.children) {
    if (!(c instanceof HTMLElement) || c.tagName === 'SCRIPT') continue;
    if (from >= 0 && !isAbove(c) && !free.some((el) => el && c.contains(el))) { if (!c.inert) { c.inert = true; c.setAttribute('inert', ''); c.dataset.uiInert = ''; } }
    else if ('uiInert' in c.dataset) { c.inert = false; c.removeAttribute('inert'); delete c.dataset.uiInert; }
  }
}

// Safari gives a tapped button no focus, so what opened something is not the focused element there: the button last tapped is
let tapped: HTMLElement | null = null;
if (typeof document !== 'undefined') document.addEventListener('click', (e) => { tapped = e.target instanceof Element ? e.target.closest<HTMLElement>('button, a[href]') : null; }, true);
const opener = () => (document.activeElement === document.body || !document.activeElement ? tapped : (document.activeElement as HTMLElement));

/** Called by a part that lies over the page, inside its Portal: it is on the stack as long as it is shown. */
export function useOverlay(o: Overlay) {
  let back: HTMLElement | null | undefined;
  onMount(() => {
    back = o.opener?.() ?? opener();
    if (!stack.length) { document.addEventListener('keydown', key); }
    stack.push(o);
    settle();
    const el = o.el();
    const first = el?.querySelector<HTMLElement>('[data-autofocus]') ?? (o.focus === 'first' && el ? focusable(el)[0] : undefined) ?? el;
    first?.focus({ preventScroll: true });
  });
  onCleanup(() => {
    const at = stack.indexOf(o);
    if (at < 0) return;
    stack.splice(at, 1);
    if (!stack.length) { document.removeEventListener('keydown', key); }
    settle();
    if (back?.isConnected && back !== document.body) back.focus({ preventScroll: true });
  });
}
