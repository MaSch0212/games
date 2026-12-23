// What lies over a page: menus, drawers, dialogs. They form a stack, and only the one on top hears Escape, the Tab key
// and a tap outside of it. When one closes, the focus goes back to what opened it. A page's own keys must stay quiet
// while `overlayOpen()`.
import { onCleanup, onMount } from 'solid-js';
import { sfx } from '../audio';

type Overlay = {
  el: () => HTMLElement | undefined;
  /** what opened it: gets the focus back; a tap on it closes nothing here, its own click does. Default: what had the focus. */
  opener?: () => HTMLElement | undefined;
  /** missing: it stays until its own buttons end it */
  onClose?: () => void;
  /** the page behind is out of reach */
  modal?: boolean;
  /** a tap outside closes it */
  tapOutside?: boolean;
  /** what gets the focus when it opens: its first button, or itself (a button marked data-autofocus goes first) */
  focus?: 'first' | 'self';
};

const stack: Overlay[] = [];
export const overlayOpen = () => stack.length > 0;

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])';
const focusable = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => e.tabIndex >= 0 && !e.closest('[hidden]'));

/** Closes one by hand (Escape, the veil, a drag), which sounds like closing. */
export function dismiss(o: Pick<Overlay, 'onClose'>) {
  if (!o.onClose) return;
  sfx('close');
  o.onClose();
}

function key(e: KeyboardEvent) {
  const top = stack.at(-1), el = top?.el();
  if (!top || !el || e.defaultPrevented) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) dismiss(top); // one still held from closing the one above does nothing
  } else if (e.key === 'Tab') {
    const all = focusable(el), at = all.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    if (all.length) all[(at < 0 ? (e.shiftKey ? all.length - 1 : 0) : at + (e.shiftKey ? all.length - 1 : 1)) % all.length].focus();
  }
}
function tap(e: PointerEvent) {
  const top = stack.at(-1), at = e.target as Node;
  if (!top?.tapOutside || top.el()?.contains(at) || top.opener?.()?.contains(at)) return;
  dismiss(top);
}

/** Puts the page out of reach while something modal is open, except what lies over it. */
function settle() {
  const from = stack.findLastIndex((o) => o.modal);
  const free = from < 0 ? [] : stack.slice(from).map((o) => o.el());
  for (const c of document.body.children) {
    if (!(c instanceof HTMLElement) || c.tagName === 'SCRIPT') continue;
    if (from >= 0 && !free.some((el) => el && c.contains(el))) { if (!c.inert) { c.inert = true; c.setAttribute('inert', ''); c.dataset.uiInert = ''; } }
    else if ('uiInert' in c.dataset) { c.inert = false; c.removeAttribute('inert'); delete c.dataset.uiInert; }
  }
}

/** Called by a part that lies over the page, inside its Portal: it is on the stack as long as it is shown. */
export function useOverlay(o: Overlay) {
  let back: HTMLElement | null | undefined;
  onMount(() => {
    back = o.opener?.() ?? (document.activeElement as HTMLElement | null);
    if (!stack.length) { document.addEventListener('keydown', key); document.addEventListener('pointerdown', tap, true); }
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
    if (!stack.length) { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', tap, true); }
    settle();
    if (back?.isConnected && back !== document.body) back.focus({ preventScroll: true });
  });
}
