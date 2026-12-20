// The game header's right corner, the same in every game: Help always at the far right, and before it what the level
// offers besides (the daily's results, editing a copy of a won level). When those do not fit beside Help, they fold
// into a More button (three dots) whose menu holds them all.
import { createEffect, createSignal, For, on, onCleanup, onMount, Show } from 'solid-js';
import { Icon } from './Icon';

export type HeadAction = {
  /** an icon of web/public/icons.svg */
  icon: string;
  /** its short name, on the button and in the menu */
  label: string;
  /** what it does, in full (the button's title and its name for screen readers) */
  title: string;
  onClick: () => void;
  /** its sound (shared/audio.ts uiSoundFor): 'open' for one that opens a dialog */
  sfx?: string;
};

export function HeadActions(props: { help: HeadAction; actions: HeadAction[]; more: string }) {
  const [folded, setFolded] = createSignal(false);
  const [open, setOpen] = createSignal(false);
  let box!: HTMLSpanElement;
  let menu: HTMLDivElement | undefined;
  let moreBtn: HTMLButtonElement | undefined;
  /** the width the unfolded buttons took: unfold again once there is that much */
  let need = 0;
  const gapOf = () => parseFloat(getComputedStyle(box).columnGap) || 0;
  /** what the buttons inside take side by side */
  const used = () => [...box.children].reduce((w, c, i) => w + (c as HTMLElement).offsetWidth + (i ? gapOf() : 0), 0);
  const fit = () => {
    // the header keeps this much room for the corner: More and Help, or Help alone, and what a game puts before them
    // (--lead: Hive's play bar on a desktop)
    const help = (box.lastElementChild as HTMLElement | null)?.offsetWidth ?? 0;
    const lead = parseFloat(getComputedStyle(box).paddingLeft) || 0;
    box.parentElement?.style.setProperty('--corner', `${Math.ceil(lead + (props.actions.length ? 2 * help + gapOf() : help))}px`);
    if (!props.actions.length) { setFolded(false); return; }
    const room = box.clientWidth - lead;
    if (!folded()) {
      const w = used();
      if (w > room + 1) { need = w; setFolded(true); }
    } else if (room >= need) setFolded(false);
  };
  onMount(() => {
    fit();
    if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
    const ro = new ResizeObserver(() => fit());
    ro.observe(box);
    onCleanup(() => ro.disconnect());
  });
  // other buttons (a level just won offers its copy): measured anew, unfolded first
  createEffect(on(() => props.actions.map((a) => a.label).join('|'), () => { setFolded(false); setOpen(false); queueMicrotask(fit); }, { defer: true }));
  createEffect(on(folded, (f) => { if (f) queueMicrotask(fit); }, { defer: true })); // a fold may be enough or not

  // the menu closes on a tap outside it, on Escape (focus back on More) and once an item is chosen
  const away = (e: PointerEvent) => { if (open() && !menu?.contains(e.target as Node) && !moreBtn?.contains(e.target as Node)) setOpen(false); };
  const key = (e: KeyboardEvent) => {
    if (!open() || e.key !== 'Escape') return;
    e.preventDefault(); e.stopPropagation();
    setOpen(false); moreBtn?.focus();
  };
  document.addEventListener('pointerdown', away, true);
  document.addEventListener('keydown', key, true);
  onCleanup(() => { document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', key, true); });
  createEffect(on(open, (o) => { if (o) queueMicrotask(() => menu?.querySelector('button')?.focus()); }, { defer: true }));

  const button = (a: HeadAction) => (
    <button type="button" class="head-btn" title={a.title} aria-label={a.title} data-sfx={a.sfx} onClick={a.onClick}>
      <Icon name={a.icon} /> <span class="lbl">{a.label}</span>
    </button>
  );
  return (
    <span class="head-actions" ref={box} classList={{ folded: folded() }}>
      <Show when={props.actions.length}>
        <Show when={folded()} fallback={<For each={props.actions}>{button}</For>}>
          <span class="head-more">
            <button type="button" class="head-btn" ref={moreBtn} title={props.more} aria-label={props.more} aria-haspopup="menu" aria-expanded={open()}
              data-sfx={open() ? 'close' : 'open'} onClick={() => setOpen(!open())}>
              <Icon name="ellipsis" />
            </button>
            <Show when={open()}>
              <div class="head-menu" role="menu" ref={menu}>
                <For each={props.actions}>{(a) => (
                  <button type="button" role="menuitem" title={a.title} data-sfx={a.sfx} onClick={() => { setOpen(false); a.onClick(); }}>
                    <Icon name={a.icon} /> <span>{a.title}</span>
                  </button>
                )}</For>
              </div>
            </Show>
          </span>
        </Show>
      </Show>
      {button(props.help)}
    </span>
  );
}
