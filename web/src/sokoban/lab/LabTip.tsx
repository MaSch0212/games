// The popup of the AI lab: board preview and texts of a level, or the results table of a round.
import { createMemo, createSignal, onCleanup, Show, type JSX } from 'solid-js';
import { Portal } from 'solid-js/web';

type Tip = { anchor: HTMLElement; content: () => JSX.Element; pinned: boolean };

export function createTip() {
  const [tip, setTip] = createSignal<Tip | null>(null); // pinned: opened by a tap, stays until tapped elsewhere
  let box: HTMLDivElement | undefined;
  const hide = () => setTip(null);
  const show = (anchor: HTMLElement, content: Tip['content'], pinned = false) => setTip({ anchor, content, pinned });

  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); };
  const onDown = (e: Event) => {
    const x = tip();
    if (x?.pinned && !x.anchor.contains(e.target as Node) && !box?.contains(e.target as Node)) hide();
  };
  window.addEventListener('scroll', hide, { passive: true });
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerdown', onDown);
  onCleanup(() => {
    window.removeEventListener('scroll', hide);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('pointerdown', onDown);
  });

  /** Shows on mouse hover and keyboard focus. */
  const hover = (content: Tip['content']) => ({
    onPointerEnter: (e: PointerEvent & { currentTarget: HTMLElement }) => { if (e.pointerType !== 'touch') show(e.currentTarget, content); },
    onPointerLeave: (e: Event) => { if (tip()?.anchor === e.currentTarget && !tip()!.pinned) hide(); },
    onFocus: (e: FocusEvent & { currentTarget: HTMLElement }) => { if (e.currentTarget.matches(':focus-visible')) show(e.currentTarget, content); },
    onBlur: (e: Event) => { if (tip()?.anchor === e.currentTarget && !tip()!.pinned) hide(); },
  });
  /** Opens and closes on tap or click. */
  const tap = (content: Tip['content']) => (e: MouseEvent & { currentTarget: HTMLElement }) => {
    const x = tip();
    if (x?.anchor === e.currentTarget && x.pinned) hide();
    else show(e.currentTarget, content, true);
  };

  // below the anchor if it fits, else above, always inside the window
  const place = (el: HTMLDivElement, anchor: HTMLElement) => queueMicrotask(() => {
    const a = anchor.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, vw = document.documentElement.clientWidth;
    let top = a.bottom + 8;
    if (top + h > innerHeight - 8) top = a.top - h - 8;
    el.style.top = Math.max(8, top) + 'px';
    el.style.left = Math.max(8, Math.min(vw - w - 8, a.left + a.width / 2 - w / 2)) + 'px';
  });

  const View = () => (
    <Show when={tip()} keyed>
      {(x) => {
        const content = createMemo(() => x.content());
        return (
          <Portal>
            <div class="lab-tip" id="lab-tip" role="tooltip" ref={(el) => { box = el; place(el, x.anchor); }}>{content()}</div>
          </Portal>
        );
      }}
    </Show>
  );
  return { hover, tap, hide, View };
}
