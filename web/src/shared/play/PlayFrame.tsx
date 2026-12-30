// The frame of a play area, the same in every game: the way back, the level, its numbers, More and the tools, round the
// board and in the place each layout has for them (docs/ui-style.md). The elements are the same in every layout and only
// play-frame.css moves them, so a device that is turned keeps the board and all that is open.
import { createEffect, createSignal, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { Portal } from 'solid-js/web';
import type { BackTo } from '../back';
import { Icon } from '../Icon';
import { createI18n } from '../i18n';
import { playLayout } from '../layout';
import { BackButton } from '../page/BackButton';
import { leftHanded } from '../prefs';
import { Slot } from '../slot';
import { fitText, FixedValue, tighten } from '../ui/FixedValue';
import { TierBars } from '../ui/Signs';
import { PlayMenu, useArmed, type PlayMenuProps } from './PlayMenu';
import { roomOf, type Room } from './room';
import '../ui/base.css';
import '../ui/button.css';
import './play-frame.css';

const { t } = createI18n({ en: { more: 'More' }, de: { more: 'Mehr' } });

/** `kind name`: "Level 60", "Daily 23 Dec", a name alone. `full`: when `name` is a short form; `by`: its author or year, in More; `note`: in place of the difficulty. */
export type PlayLevel = { kind?: string; name: string; full?: string; by?: string; tier?: number; tierName?: string; note?: JSX.Element };

export type ToolProps = {
  icon?: string;
  /** in place of the icon (a ring that fills) */
  picture?: JSX.Element;
  name: string;
  /** the name it has at other times (Resume for Pause): in a desktop's bar it is as wide as the longer one, so nothing beside it moves */
  other?: string;
  /** a fuller name for screen readers */
  label?: string;
  /** its key, shown where there is a keyboard */
  keys?: string;
  /** how many are left */
  count?: string | number;
  /** none is left: `count` is the time until the next one. Given (also false), the count keeps the box a time needs in a desktop's bar */
  waits?: boolean;
  /** gold: what is used most; red: something is wrong; violet: something special is ready; magnet: pressed, and pulling */
  kind?: 'raised' | 'gold' | 'red' | 'violet' | 'magnet';
  pressed?: boolean;
  /** a ring round it while what it gave is still on the board (a tip); its count waits until then */
  ring?: 'gold' | 'violet';
  disabled?: boolean;
  /** `restart`: Restart beside More; `float`: small and over the board where there is no room for it (arrow buttons on a phone, a low window on its side); `warn`: it comes and goes, beside the last tool on a phone's side */
  place?: 'restart' | 'float' | 'warn';
  popup?: 'menu' | 'dialog';
  expanded?: boolean;
  /** 0 to 1: how far the next one is, along its lower edge */
  fill?: number;
  sfx?: string;
  onClick?: (e: MouseEvent & { currentTarget: HTMLButtonElement }) => void;
  /** works as long as it is held (then without onClick) */
  onHold?: (on: boolean) => void;
  ref?: (el: HTMLButtonElement) => void;
};

/** One of the buttons beside the board. */
export function Tool(props: ToolProps) {
  let holding: number | null = null; // the pointer that holds it: the last one pressed
  const press = (e: PointerEvent & { currentTarget: HTMLButtonElement }) => {
    if (!props.onHold || e.button !== 0) return;
    e.preventDefault();
    holding = e.pointerId;
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* a pointer the browser no longer tracks */ }
    props.onHold(true);
  };
  const letGo = (e: PointerEvent) => {
    if (e.pointerId !== holding) return;
    holding = null;
    props.onHold?.(false);
  };
  const label = () => { const name = props.label ?? props.name; return props.count === undefined ? (props.label || props.keys ? name : undefined) : `${name}, ${props.count}`; };
  return (
    <button ref={(el) => props.ref?.(el)} type="button" class={`ui-btn ui-${props.kind ?? 'raised'} ui-tile ui-tool ${props.kind === 'red' ? 'ui-alarm' : ''} ${props.onHold ? 'ui-tool-hold' : ''}`.replace(/\s+/g, ' ').trim()} data-ring={props.ring} data-place={props.place} aria-label={label()} title={props.label} aria-pressed={props.pressed}
      aria-haspopup={props.popup} aria-expanded={props.expanded} disabled={props.disabled} data-sfx={props.sfx}
      onClick={(e) => props.onClick?.(e)} onPointerDown={press} onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={letGo} onContextMenu={(e) => { if (props.onHold) e.preventDefault(); }}>
      <Show when={props.picture} fallback={<Show when={props.icon}>{(n) => <Icon name={n()} class="ui-i" />}</Show>}>{props.picture}</Show>
      <span class="ui-tool-name" data-other={props.other}>{props.name}</span>
      <Show when={props.count !== undefined && !props.ring}><span class="ui-tool-count" classList={{ 'ui-tool-count-timed': props.waits !== undefined, 'ui-tool-count-wait': props.waits }} aria-hidden="true">{props.count}</span></Show>
      <Show when={props.keys && playLayout() === 'desktop'}><kbd aria-hidden="true">{props.keys}</kbd></Show>
      <Show when={props.fill !== undefined}><i class="ui-tool-fill" style={{ '--fill': `${Math.round(props.fill! * 100)}%` }} /></Show>
    </button>
  );
}

/** Restart beside the board, for fingers; a desktop's bar has its own. It asks "Sure?" as the one in the drawer does. For `PlayFrame`'s `again`. */
export function RestartTool(props: { name: string; restart: { onRestart: () => void; sure: () => boolean }; disabled?: boolean }) {
  const again = useArmed(() => props.restart.onRestart(), () => props.restart.sure());
  return (
    <Show when={playLayout() !== 'desktop'}>
      <Tool icon="rotate-ccw" name={again.armed() ? again.word() : props.name} kind={again.armed() ? 'red' : undefined} place="restart" disabled={props.disabled}
        sfx={again.armed() || !props.restart.sure() ? 'none' : 'tap'} onClick={again.press} />
    </Show>
  );
}

/** A number of the level in play. `usual`: the longest common one, which its box is made for; `sub`: small, beside or below it; `onClick`: it is a button (Hive's clock, which pauses; Marbles' belt, which opens a `ToolBubble` at it: `ref` and `expanded`). */
export function Value(props: { name?: string; icon?: JSX.Element; value: string; usual: string; sub?: string; label?: string; alert?: boolean; expanded?: boolean; ref?: (el: HTMLButtonElement) => void; onClick?: () => void }) {
  const In = () => <>
    {props.icon}
    <Show when={props.name}><span class="ui-value-name">{props.name}</span></Show>
    <span class="ui-value-text"><FixedValue class="ui-value-number" value={props.value} usual={props.usual} /><Show when={props.sub}><span class="ui-value-sub">{props.sub}</span></Show></span>
  </>;
  return (
    <Show when={props.onClick} fallback={<span class="ui-value" classList={{ 'ui-value-alert': props.alert }} role={props.label ? 'img' : undefined} aria-label={props.label} title={props.label}><In /></span>}>
      <button ref={(el) => props.ref?.(el)} type="button" class="ui-value ui-value-button" classList={{ 'ui-value-alert': props.alert }} aria-label={props.label} title={props.label} aria-expanded={props.expanded} data-sfx={props.expanded ? 'close' : 'open'} onClick={() => props.onClick?.()}><In /></button>
    </Show>
  );
}

/** The level's name keeps its box: too long, it gets smaller, then takes two lines, then ends in "…" (More has it in full). */
function Name(props: { level: PlayLevel; fits: (name: { full: () => void; fit: () => void }) => void }) {
  let box!: HTMLSpanElement;
  /** As it would be with room enough, on one line. */
  const full = () => {
    const base = parseFloat(getComputedStyle(box).getPropertyValue('--name')) || 18;
    box.style.fontSize = `${base}px`;
    box.classList.remove('ui-play-name-two', 'ui-play-name-alone');
    return base;
  };
  const fit = () => {
    const base = full(), least = Math.max(13, base * 0.6);
    // no room for its kind ("Daily") even at the smallest: the name alone, so no word is cut in two
    const kind = box.querySelector<HTMLElement>('.ui-play-kind');
    if (kind && (kind.offsetWidth * least) / base > box.clientWidth) box.classList.add('ui-play-name-alone');
    const { px, lines } = fitText(box.clientWidth, box.scrollWidth, base, least);
    box.style.fontSize = `${px}px`;
    box.classList.toggle('ui-play-name-two', lines === 2);
  };
  props.fits({ full, fit });
  onMount(() => {
    if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
    const ro = new ResizeObserver(fit);
    ro.observe(box.parentElement!);
    onCleanup(() => ro.disconnect());
  });
  createEffect(() => { playLayout(); props.level.name; props.level.kind; queueMicrotask(fit); });
  return <span class="ui-play-name" ref={box}><Show when={props.level.kind}><span class="ui-play-kind">{props.level.kind} </span></Show><span>{props.level.name}</span></span>;
}

/**
 * `values`: `Value`s; `meter`: a row of its own on a phone (Bubbles' stars); `tools`: `Tool`s, the most used one last;
 * `bar`: `Tool`s only a desktop's bar has (Restart); `center`: between More and the tools, on a desktop where a tablet on its side has it (Hive's switch); `pad`: arrow
 * buttons; `again`: a `RestartTool`, beside More; `under`: the board lies under everything (Hive's, which can be moved), and `onRoom` says how much is taken at
 * each edge; `paused`: the clock stands, so the numbers are lit, also over the drawer.
 */
export function PlayFrame(props: {
  back: BackTo; onLeave?: (e: MouseEvent) => void;
  level: PlayLevel; plate?: boolean;
  values?: JSX.Element; meter?: JSX.Element; tools?: JSX.Element; bar?: JSX.Element; center?: JSX.Element; pad?: JSX.Element; again?: JSX.Element;
  menu: PlayMenuProps; menuOpen: boolean; onMenu: (open: boolean) => void;
  under?: boolean; onRoom?: (room: Room) => void; paused?: boolean; ref?: (el: HTMLElement) => void; children: JSX.Element;
}) {
  let more!: HTMLButtonElement;
  const desktop = () => playLayout() === 'desktop';
  let frame!: HTMLElement;
  let named: { full: () => void; fit: () => void } | undefined;
  /** On its side: too low for More, Restart and the tools below each other, a `float` tool leaves the column, then all get lower. */
  const fitColumn = () => {
    delete frame.dataset.float;
    delete frame.dataset.short;
    const foot = frame.querySelector('.ui-play-foot');
    if (!foot || !playLayout().endsWith('-side')) return;
    const over = () => foot.scrollHeight > foot.clientHeight + 1;
    if (over() && foot.querySelector('[data-place="float"]')) frame.dataset.float = '';
    if (over()) frame.dataset.short = '';
  };
  // a narrow window with a mouse: the bar gets tighter until the level's name has its room
  const fit = () => {
    delete frame.dataset.tight;
    frame.toggleAttribute('data-narrow', frame.clientWidth < 900); // a tablet too narrow for the meter and Restart in one row
    fitColumn();
    const name = frame.querySelector('.ui-play-name'), info = frame.querySelector('.ui-play-info');
    if (!desktop() || !name || !info) return;
    named?.full();
    const wide = (el: Element) => el.scrollWidth > el.clientWidth + 1;
    tighten((level) => { frame.dataset.tight = `${level}`; return !wide(name) && !wide(info); });
    if (wide(name)) { frame.dataset.tight = '2'; if (wide(info)) frame.dataset.tight = '3'; } // a long name takes two lines before the tools lose theirs
    named?.fit();
  };
  onMount(() => {
    if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
    const ro = new ResizeObserver(fit);
    for (const el of [frame, ...frame.querySelectorAll('.ui-play-foot, .ui-play-tools')]) ro.observe(el); // (a tool that gets another name, such as Resume)
    onCleanup(() => ro.disconnect());
  });
  const [lit, setLit] = createSignal<DOMRect>(); // where the numbers are, for their picture over the drawer's veil
  const measure = () => {
    if (!frame.isConnected) return;
    const found = [...frame.querySelectorAll('.ui-play-back, .ui-play-level, .ui-play-info > .ui-values, .ui-play-meter, .ui-play-more, .ui-play-center, .ui-play-tools')];
    props.onRoom?.(roomOf(found.map((el) => el.getBoundingClientRect()), { width: innerWidth, height: innerHeight }, playLayout()));
    setLit(frame.querySelector('.ui-values')?.getBoundingClientRect());
  };
  onMount(() => {
    if (!props.onRoom || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    for (const el of [frame, ...frame.querySelectorAll('.ui-play-back, .ui-play-level, .ui-values, .ui-play-center, .ui-play-tools')]) ro.observe(el);
    onCleanup(() => ro.disconnect());
    createEffect(() => { playLayout(); leftHanded(); requestAnimationFrame(measure); });
  });
  return (
    <main class="ui-play" ref={(el) => { frame = el; props.ref?.(el); }} data-hand={leftHanded() ? 'left' : 'right'} data-under={props.under ? '' : undefined} data-paused={props.paused ? '' : undefined}>
      <div class="ui-play-back"><BackButton {...props.back} onLeave={props.onLeave} /></div>
      <div class="ui-play-info">
        <h1 class="ui-play-level" classList={{ 'ui-play-plate': props.plate }}>
          <Show when={props.level.tier}>{(n) => <TierBars tier={n()} name={props.level.tierName ?? ''} size={15} />}</Show>
          <Name level={props.level} fits={(n) => { named = n; }} />
          {props.level.note}
        </h1>
        <Slot class="ui-values">{props.values}</Slot>
      </div>
      <Slot class="ui-play-meter">{props.meter}</Slot>
      <div class="ui-play-board">{props.children}</div>
      <div class="ui-play-foot">
        <div class="ui-play-more"><Tool icon="menu" name={t('more')} popup="dialog" expanded={props.menuOpen} pressed={desktop() && props.menuOpen ? true : undefined} sfx={props.menuOpen ? 'close' : 'open'} ref={(el) => { more = el; }} onClick={() => props.onMenu(!props.menuOpen)} />{props.again}</div>
        <Slot class="ui-play-center">{props.center}</Slot>
        <div class="ui-play-tools"><Show when={desktop()}>{props.bar}</Show>{props.tools}</div>
      </div>
      <Slot class="ui-play-pad">{props.pad}</Slot>
      <Show when={props.menuOpen}><PlayMenu {...props.menu} anchor={more} back={props.back} onLeave={props.onLeave} level={props.level} onClose={() => props.onMenu(false)} /></Show>
      <Show when={props.paused && props.menuOpen && !desktop() && playLayout() !== 'phone-side' && lit()}>{(at) => <Portal><div class="ui-play-lit" data-under="" aria-hidden="true" style={{ left: `${at().left}px`, top: `${at().top}px`, width: `${at().width}px` }}><div class="ui-values">{props.values}</div></div></Portal>}</Show>
    </main>
  );
}
