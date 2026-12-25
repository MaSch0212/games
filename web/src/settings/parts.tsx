// What the tabs of the settings are made of: cards with a title, rows with a switch, and their place in one or two columns.
import { Show, type JSX } from 'solid-js';
import { Icon } from '../shared/Icon';
import { Slot } from '../shared/slot';
import { Card } from '../shared/ui/Card';
import { stepTo } from '../shared/ui/Choice';

/** `end`: at the right of its title. */
export const Part = (props: { icon: string; title: string; end?: JSX.Element; class?: string; children: JSX.Element }) => (
  <Card class={`set-card ${props.class ?? ''}`} label={props.title}>
    <div class="set-head"><h2><Icon name={props.icon} class="ui-i" /><span>{props.title}</span></h2><Slot class="set-end">{props.end}</Slot></div>
    {props.children}
  </Card>
);

/** One thing with its switch or button at the right. */
export const Row = (props: { title: string; text?: string; children: JSX.Element }) => (
  <div class="set-row"><div><strong>{props.title}</strong><Show when={props.text}><p>{props.text}</p></Show></div>{props.children}</div>
);

/**
 * Two columns, on a phone one: `left`, `right`, `under` (which stands below `left` in two columns). `mixed`: on a phone the cards of
 * both sides take turns, by the style sheet's order.
 */
export const Sides = (props: { left: JSX.Element; right: JSX.Element; under?: JSX.Element; mixed?: boolean }) => (
  <div class="set-sides" classList={{ 'set-mixed': props.mixed }}>
    <div class="set-left">{props.left}</div>
    <div class="set-right">{props.right}</div>
    <Slot class="set-under">{props.under}</Slot>
  </div>
);

/** The arrow keys in a radiogroup of pictures: they move and choose, past what cannot be chosen. */
export function pickByKey(e: KeyboardEvent & { currentTarget: HTMLElement }) {
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not(:disabled)')];
  const at = all.indexOf(document.activeElement as HTMLElement), to = at < 0 ? null : stepTo(e.key, at, all.length);
  if (to === null) return;
  e.preventDefault();
  all[to].focus();
  all[to].click();
}
