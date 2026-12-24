// Comes up from the bottom of a phone, over what is there: the tools and numbers a play area has no room for, a long
// list. Closes by a drag down, a tap beside it, or Escape. In a play area or an editor on a phone on its side it comes
// from the edge at the tools instead, so the board stays in view; what is in it then has a cross to close it.
import { createSignal, onCleanup, Show, type JSX } from 'solid-js';
import { Portal } from 'solid-js/web';
import { leave } from './leave';
import { dismiss, useOverlay } from './overlay';
import { createI18n } from '../i18n';
import { playLayout } from '../layout';
import { leftHanded } from '../prefs';
import './veil.css';
import './drawer.css';

const { t } = createI18n({ en: { close: 'Close' }, de: { close: 'Schließen' } });

type DrawerProps = { label: string; class?: string; opener?: HTMLElement; /** what stays in reach behind the veil (a selector): a tap on it closes the drawer and reaches it */ through?: string; onClose: () => void; children: JSX.Element };
const FAR = 80; // px: dragged this far down it closes

function Body(props: DrawerProps) {
  let el!: HTMLDivElement, veil!: HTMLDivElement;
  const overlay = { el: () => el, opener: () => props.opener, onClose: () => props.onClose(), modal: true };
  useOverlay(overlay);
  onCleanup(() => leave(el, veil, playLayout() !== 'phone-side' ? 'translateY(100%)' : `translateX(${leftHanded() ? '-' : ''}100%)`));
  const [pull, setPull] = createSignal(0);
  let from: number | null = null, dragged = false;
  const down = (e: PointerEvent) => { from = e.clientY; dragged = false; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); };
  const move = (e: PointerEvent) => { if (from === null) return; setPull(Math.max(0, e.clientY - from)); if (Math.abs(e.clientY - from) > 6) dragged = true; };
  const up = () => {
    const far = from !== null && pull() >= FAR;
    from = null;
    if (far) dismiss(overlay); else setPull(0);
  };
  const tap = () => { if (dragged) dragged = false; else dismiss(overlay); }; // the click that ends a drag is none
  const beside = (e: MouseEvent) => {
    const el = props.through ? document.querySelector<HTMLElement>(props.through) : null, r = el?.getBoundingClientRect();
    if (!r || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { dismiss(overlay); return; }
    props.onClose();
    el!.click(); // (its own sound)
  };
  return (
    <>
      <div class="ui-veil ui-drawer-veil" ref={veil} onClick={beside} />
      <div class={`ui-drawer ${leftHanded() ? 'ui-drawer-left' : ''} ${props.class ?? ''}`.trim()} ref={el} role="dialog" aria-modal="true" aria-label={props.label} tabIndex={-1}
        style={{ transform: pull() ? `translateY(${pull()}px)` : undefined }}>
        <Show when={playLayout() !== 'phone-side'}><button type="button" class="ui-drawer-grip" aria-label={t('close')} data-sfx="none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={tap}><i /></button></Show>
        <div class="ui-drawer-in">{props.children}</div>
      </div>
    </>
  );
}
export const Drawer = (props: DrawerProps) => <Portal><Body {...props} /></Portal>;
