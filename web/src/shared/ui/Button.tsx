// The buttons of the app (docs/ui-style.md): raised from the page, going down when pressed. Gold is the one thing most
// players want next, red only what cannot be undone, quiet what matters least.
import { A } from '@solidjs/router';
import { Show, type JSX } from 'solid-js';
import { Icon } from '../Icon';
import { playLayout } from '../layout';
import { Slot } from '../slot';
import './base.css';
import './button.css';

export type ButtonProps = {
  icon?: string;
  children?: JSX.Element;
  /** its key, shown behind the text in a play area with a keyboard */
  keys?: string;
  /** its name when it has no text, or a fuller one than its text */
  label?: string;
  kind?: 'raised' | 'gold' | 'red' | 'quiet';
  /** pill: the icon beside the text; tile: the icon over it; round: the icon alone */
  shape?: 'pill' | 'tile' | 'round';
  /** leads there: a link that looks like a button */
  href?: string;
  state?: unknown;
  pressed?: boolean;
  /** opens a menu or a dialog, and whether it is open */
  popup?: 'menu' | 'dialog';
  expanded?: boolean;
  disabled?: boolean;
  /** in a menu */
  role?: 'menuitem' | 'menuitemradio';
  checked?: boolean;
  /** which of how many, in a list that is not drawn whole (MenuList) */
  place?: [number, number];
  /** its sound when it is not the tap (shared/audio.ts uiSoundFor): open, close, toggle, none */
  sfx?: string;
  class?: string;
  type?: 'button' | 'submit';
  ref?: HTMLElement | ((el: HTMLElement) => void);
  onClick?: (e: MouseEvent) => void;
};

export function Button(props: ButtonProps) {
  const cls = () => `ui-btn ui-${props.kind ?? 'raised'} ui-${props.shape ?? 'pill'} ${props.class ?? ''}`.trim();
  const inside = () => (
    <>
      <Show when={props.icon}>{(name) => <Icon name={name()} class="ui-i" />}</Show>
      <Slot tag="span" class="ui-btn-text">{props.children}</Slot>
      <Show when={props.keys && playLayout() === 'desktop'}><kbd aria-hidden="true">{props.keys}</kbd></Show>
    </>
  );
  return (
    <Show when={props.href !== undefined} fallback={
      <button ref={props.ref as (el: HTMLButtonElement) => void} type={props.type ?? 'button'} class={cls()} title={props.label} aria-label={props.label} role={props.role} aria-checked={props.checked} aria-posinset={props.place?.[0]} aria-setsize={props.place?.[1]}
        aria-pressed={props.pressed} aria-haspopup={props.popup} aria-expanded={props.expanded} disabled={props.disabled} data-sfx={props.sfx}
        onClick={(e) => props.onClick?.(e)}>
        {inside()}
      </button>
    }>
      <A ref={props.ref as (el: HTMLAnchorElement) => void} href={props.href!} state={props.state} class={cls()} title={props.label} aria-label={props.label} role={props.role}
        data-sfx={props.sfx} onClick={(e) => props.onClick?.(e)}>
        {inside()}
      </A>
    </Show>
  );
}
