// Comes up from the bottom of a phone, over what is there: the tools and numbers a play area has no room for, a long
// list. Closes by a drag down, a tap beside it, or Escape.
import { createSignal, type JSX } from 'solid-js';
import { Portal } from 'solid-js/web';
import { dismiss, useOverlay } from './overlay';
import './veil.css';
import './drawer.css';

type DrawerProps = { label: string; opener?: HTMLElement; onClose: () => void; children: JSX.Element };
const FAR = 80; // px: dragged this far down it closes

function Body(props: DrawerProps) {
  let el!: HTMLDivElement;
  const overlay = { el: () => el, opener: () => props.opener, onClose: () => props.onClose(), modal: true };
  useOverlay(overlay);
  const [pull, setPull] = createSignal(0);
  let from: number | null = null;
  const down = (e: PointerEvent) => { from = e.clientY; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); };
  const move = (e: PointerEvent) => { if (from !== null) setPull(Math.max(0, e.clientY - from)); };
  const up = () => {
    const far = from !== null && pull() >= FAR;
    from = null;
    if (far) dismiss(overlay); else setPull(0);
  };
  return (
    <>
      <div class="ui-veil" onClick={() => dismiss(overlay)} />
      <div class="ui-drawer" ref={el} role="dialog" aria-modal="true" aria-label={props.label} tabIndex={-1}
        style={{ transform: pull() ? `translateY(${pull()}px)` : undefined }}>
        <div class="ui-drawer-grip" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><i /></div>
        <div class="ui-drawer-in">{props.children}</div>
      </div>
    </>
  );
}
export const Drawer = (props: DrawerProps) => <Portal><Body {...props} /></Portal>;
