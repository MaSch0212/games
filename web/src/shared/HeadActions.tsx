// The game header's right corner, the same in every game: Help always at the far right, and before it what the level
// offers besides (the daily's results, editing a copy of a won level). The title comes first: when the corner leaves it
// too little room, what the level offers folds into a More button (three dots) beside Help, and when even that is too
// much, Help goes into More's menu too and More alone is left in the corner.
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

/** How far the corner is folded: 0 every button, 1 More and Help, 2 More alone (Help in its menu) */
type Fold = 0 | 1 | 2;

export function HeadActions(props: { help: HeadAction; actions: HeadAction[]; more: string }) {
  const [fold, setFold] = createSignal<Fold>(0);
  const [open, setOpen] = createSignal(false);
  let box!: HTMLSpanElement;
  let menu: HTMLDivElement | undefined;
  let moreBtn: HTMLButtonElement | undefined;
  /** widths last seen: every button unfolded, Help, More, the back link with its name and without */
  let all = Infinity, helpW = 0, moreW = 0, backFull = 0, backSmall = 0;
  const [small, setSmall] = createSignal(false);
  const gapOf = () => parseFloat(getComputedStyle(box).columnGap) || 0;
  /** what the buttons inside take side by side */
  const used = () => [...box.children].reduce((w, c, i) => w + (c as HTMLElement).offsetWidth + (i ? gapOf() : 0), 0);
  /** the title's full width, on one line each (it wraps when squeezed) */
  const titleWidth = (t: HTMLElement) => {
    const was = t.style.width;
    t.style.width = 'max-content';
    const w = t.offsetWidth;
    t.style.width = was;
    return w;
  };
  const fit = () => {
    const gap = gapOf();
    // what a game puts before the buttons (--lead: Hive's play bar on a desktop)
    const lead = parseFloat(getComputedStyle(box).paddingLeft) || 0;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    if (fold() === 0) all = used();
    helpW = box.querySelector<HTMLElement>('.head-help')?.offsetWidth ?? helpW;
    moreW = box.querySelector<HTMLElement>('.head-more')?.offsetWidth ?? moreW;
    const more = moreW || 2.6 * rem; // not shown yet
    const head = box.parentElement, back = head?.firstElementChild as HTMLElement | null, title = box.previousElementSibling as HTMLElement | null;
    const n = props.actions.length;
    const widths: Record<Fold, number> = { 0: n ? all : helpW, 1: more + gap + helpW, 2: more };
    let next: Fold = 0, compact = false;
    if (head && back && title && title !== back) {
      if (small()) backSmall = back.offsetWidth; else backFull = back.offsetWidth;
      const headGap = parseFloat(getComputedStyle(head).columnGap) || 0;
      // the room the title leaves for the corner, beside the back link with its name or without
      const room = (b: number) => head.clientWidth - b - titleWidth(title) - 2 * headGap - lead + 1;
      // the title first; then, as room runs out: the back link without its name, the level's buttons into More beside
      // Help, and last Help into More too
      const ways: [Fold, boolean][] = [[0, false], [0, true], ...(n > 1 ? [[1, true] as [Fold, boolean]] : []), [2, true]];
      const fits = ways.find(([f, c]) => (f === 0 || n) && room(c ? backSmall || Math.min(backFull, 2.75 * rem) : backFull) >= widths[f]);
      [next, compact] = fits ?? (n ? [2, true] : [0, true]);
    }
    head?.style.setProperty('--corner', `${Math.ceil(lead + widths[next])}px`);
    const changed = compact !== small() || next !== fold();
    if (compact !== small()) { setSmall(compact); head?.classList.toggle('back-small', compact); }
    if (next !== fold()) { setFold(next); setOpen(false); }
    if (changed) queueMicrotask(fit); // measured again as changed
  };
  onMount(() => {
    fit();
    if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
    // the corner, the header and the title: a title that grows (a best time once won) takes room from the corner
    const ro = new ResizeObserver(() => fit());
    ro.observe(box);
    if (box.parentElement) ro.observe(box.parentElement);
    const title = box.previousElementSibling;
    if (title) ro.observe(title);
    // its text may grow without its box growing (a line that does not wrap): watched as text
    const mo = title ? new MutationObserver(() => fit()) : null;
    if (title) mo!.observe(title, { subtree: true, childList: true, characterData: true });
    onCleanup(() => mo?.disconnect());
    onCleanup(() => ro.disconnect());
  });
  // other buttons (a level just won offers its copy): measured anew, unfolded first
  createEffect(on(() => props.actions.map((a) => a.label).join('|'), () => { all = Infinity; setFold(0); setOpen(false); queueMicrotask(fit); }, { defer: true }));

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

  const button = (a: HeadAction, cls = '') => (
    <button type="button" class={`head-btn ${cls}`.trim()} title={a.title} aria-label={a.title} data-sfx={a.sfx} onClick={a.onClick}>
      <Icon name={a.icon} /> <span class="lbl">{a.label}</span>
    </button>
  );
  const items = () => (fold() === 2 ? [...props.actions, props.help] : props.actions);
  return (
    <span class="head-actions" ref={box} data-fold={fold()}>
      <Show when={props.actions.length}>
        <Show when={fold() > 0} fallback={<For each={props.actions}>{(a) => button(a)}</For>}>
          <span class="head-more">
            <button type="button" class="head-btn" ref={moreBtn} title={props.more} aria-label={props.more} aria-haspopup="menu" aria-expanded={open()}
              data-sfx={open() ? 'close' : 'open'} onClick={() => setOpen(!open())}>
              <Icon name="ellipsis" />
            </button>
            <Show when={open()}>
              <div class="head-menu" role="menu" ref={menu}>
                <For each={items()}>{(a) => (
                  <button type="button" role="menuitem" title={a.title} data-sfx={a.sfx} onClick={() => { setOpen(false); a.onClick(); }}>
                    <Icon name={a.icon} /> <span>{a.title}</span>
                  </button>
                )}</For>
              </div>
            </Show>
          </span>
        </Show>
      </Show>
      <Show when={fold() < 2}>{button(props.help, 'head-help')}</Show>
    </span>
  );
}
