// The frame of a play area, the same in every game: the way back, the level, its numbers, More and the tools, round the
// board and in the place each layout has for them (docs/ui-style.md). The elements are the same in every layout and only
// play-frame.css moves them, so a device that is turned keeps the board and all that is open.
import { createEffect, onCleanup, onMount, Show, type JSX } from 'solid-js';
import type { BackTo } from '../BackLink';
import { Icon } from '../Icon';
import { createI18n } from '../i18n';
import { playLayout } from '../layout';
import { BackButton } from '../page/BackButton';
import { leftHanded } from '../prefs';
import { Slot } from '../slot';
import { fitText, FixedValue, tighten } from '../ui/FixedValue';
import { TierBars } from '../ui/Signs';
import { PlayMenu, type PlayMenuProps } from './PlayMenu';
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
  /** a fuller name for screen readers */
  label?: string;
  /** its key, shown where there is a keyboard */
  keys?: string;
  /** how many are left */
  count?: string | number;
  /** gold: what is used most; red: something is wrong; violet: something special is ready; magnet: pressed, and pulling */
  kind?: 'raised' | 'gold' | 'red' | 'violet' | 'magnet';
  pressed?: boolean;
  disabled?: boolean;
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
  const hold = (on: boolean) => (e: PointerEvent & { currentTarget: HTMLButtonElement }) => {
    if (!props.onHold) return;
    if (on) { e.currentTarget.setPointerCapture?.(e.pointerId); e.preventDefault(); }
    props.onHold(on);
  };
  const label = () => { const name = props.label ?? props.name; return props.count === undefined ? (props.label || props.keys ? name : undefined) : `${name}, ${props.count}`; };
  return (
    <button ref={(el) => props.ref?.(el)} type="button" class={`ui-btn ui-${props.kind ?? 'raised'} ui-tile ui-tool ${props.onHold ? 'ui-tool-hold' : ''}`.trim()} aria-label={label()} title={props.label} aria-pressed={props.pressed}
      aria-haspopup={props.popup} aria-expanded={props.expanded} disabled={props.disabled} data-sfx={props.sfx}
      onClick={(e) => props.onClick?.(e)} onPointerDown={hold(true)} onPointerUp={hold(false)} onPointerCancel={hold(false)} onContextMenu={(e) => { if (props.onHold) e.preventDefault(); }}>
      <Show when={props.picture} fallback={<Show when={props.icon}>{(n) => <Icon name={n()} class="ui-i" />}</Show>}>{props.picture}</Show>
      <span class="ui-tool-name">{props.name}</span>
      <Show when={props.count !== undefined}><span class="ui-tool-count" aria-hidden="true">{props.count}</span></Show>
      <Show when={props.keys && playLayout() === 'desktop'}><kbd aria-hidden="true">{props.keys}</kbd></Show>
      <Show when={props.fill !== undefined}><i class="ui-tool-fill" style={{ '--fill': `${Math.round(props.fill! * 100)}%` }} /></Show>
    </button>
  );
}

/** A number of the level in play. `usual`: the longest common one, which its box is made for; `sub`: small, beside or below it. */
export const Value = (props: { name?: string; icon?: JSX.Element; value: string; usual: string; sub?: string; label?: string; alert?: boolean }) => (
  <span class="ui-value" classList={{ 'ui-value-alert': props.alert }} role={props.label ? 'img' : undefined} aria-label={props.label} title={props.label}>
    {props.icon}
    <Show when={props.name}><span class="ui-value-name">{props.name}</span></Show>
    <span class="ui-value-text"><FixedValue class="ui-value-number" value={props.value} usual={props.usual} /><Show when={props.sub}><span class="ui-value-sub">{props.sub}</span></Show></span>
  </span>
);

/** The level's name keeps its box: too long, it gets smaller, then takes two lines, then ends in "…" (More has it in full). */
function Name(props: { level: PlayLevel }) {
  let box!: HTMLSpanElement;
  const fit = () => {
    const base = parseFloat(getComputedStyle(box).getPropertyValue('--name')) || 18;
    box.style.fontSize = `${base}px`;
    box.classList.remove('ui-play-name-two');
    const { px, lines } = fitText(box.clientWidth, box.scrollWidth, base, Math.max(13, base * 0.6));
    box.style.fontSize = `${px}px`;
    box.classList.toggle('ui-play-name-two', lines === 2);
  };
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
 * `bar`: `Tool`s only a desktop's bar has (Restart); `center`: between More and the tools (Hive's switch); `pad`: arrow
 * buttons; `under`: the board lies under everything (Hive's, which can be moved).
 */
export function PlayFrame(props: {
  back: BackTo; onLeave?: (e: MouseEvent) => void;
  level: PlayLevel; plate?: boolean;
  values?: JSX.Element; meter?: JSX.Element; tools?: JSX.Element; bar?: JSX.Element; center?: JSX.Element; pad?: JSX.Element;
  menu: PlayMenuProps; menuOpen: boolean; onMenu: (open: boolean) => void;
  under?: boolean; ref?: (el: HTMLElement) => void; children: JSX.Element;
}) {
  let more!: HTMLButtonElement;
  const desktop = () => playLayout() === 'desktop';
  let frame!: HTMLElement;
  // a narrow window with a mouse: the bar gets tighter until the level's name has its room
  const fit = () => {
    delete frame.dataset.tight;
    const name = frame.querySelector('.ui-play-name'), info = frame.querySelector('.ui-play-info');
    if (!desktop() || !name || !info) return;
    tighten((level) => { frame.dataset.tight = `${level}`; return name.scrollWidth <= name.clientWidth + 1 && info.scrollWidth <= info.clientWidth + 1; });
  };
  onMount(() => {
    if (typeof ResizeObserver === 'undefined') return; // tests (jsdom)
    const ro = new ResizeObserver(fit);
    ro.observe(frame);
    onCleanup(() => ro.disconnect());
  });
  return (
    <main class="ui-play" ref={(el) => { frame = el; props.ref?.(el); }} data-hand={leftHanded() ? 'left' : 'right'} data-under={props.under ? '' : undefined}>
      <div class="ui-play-back"><BackButton {...props.back} onLeave={props.onLeave} /></div>
      <div class="ui-play-info">
        <h1 class="ui-play-level" classList={{ 'ui-play-plate': props.plate }}>
          <Show when={props.level.tier}>{(n) => <TierBars tier={n()} name={props.level.tierName ?? ''} size={15} />}</Show>
          <Name level={props.level} />
          {props.level.note}
        </h1>
        <Slot class="ui-values">{props.values}</Slot>
      </div>
      <Slot class="ui-play-meter">{props.meter}</Slot>
      <div class="ui-play-board">{props.children}</div>
      <div class="ui-play-foot">
        <div class="ui-play-more"><Tool icon="menu" name={t('more')} popup="dialog" expanded={props.menuOpen} pressed={desktop() && props.menuOpen ? true : undefined} sfx={props.menuOpen ? 'close' : 'open'} ref={(el) => { more = el; }} onClick={() => props.onMenu(!props.menuOpen)} /></div>
        <Slot class="ui-play-center">{props.center}</Slot>
        <div class="ui-play-tools"><Show when={desktop()}>{props.bar}</Show>{props.tools}</div>
      </div>
      <Slot class="ui-play-pad">{props.pad}</Slot>
      <Show when={props.menuOpen}><PlayMenu {...props.menu} anchor={more} back={props.back} onLeave={props.onLeave} level={props.level} onClose={() => props.onMenu(false)} /></Show>
    </main>
  );
}
