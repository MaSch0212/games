// A small card with a picture, a title and a line below it, for what has its season: a holiday's levels, the year in
// review. It leads somewhere (`href`) or does something (`onClick`); with `chosen` it is one of a list.
import { Show, type JSX } from 'solid-js';
import type { HolidayId } from '../holiday';
import { Icon } from '../Icon';
import { Card } from '../ui/Card';
import './season-card.css';

/** `holiday`: in that holiday's colours; `done`: a tick in place of the arrow. */
export function SeasonCard(props: {
  icon: JSX.Element; title: string; text: string; holiday?: HolidayId;
  href?: string; onClick?: (e: MouseEvent) => void; chosen?: boolean; done?: boolean; popup?: boolean; sfx?: string;
}) {
  const cls = () => `ui-season ${props.holiday ? 'ui-holiday-card' : ''} ${props.chosen ? 'ui-season-chosen' : ''}`.replace(/\s+/g, ' ').trim();
  const inside = () => (
    <>
      <span class="ui-season-icon" aria-hidden="true">{props.icon}</span>
      <span class="ui-season-text"><strong>{props.title}</strong><span>{props.text}</span></span>
      <Icon name={props.done ? 'circle-check' : 'chevron-right'} class={`ui-i ${props.done ? 'ui-season-done' : ''}`} />
    </>
  );
  return (
    <div class="ui-season-box" data-holiday={props.holiday}>
      <Show when={props.href !== undefined} fallback={
        <button type="button" class={`ui-card ui-card-link ${cls()}`} aria-pressed={props.chosen} aria-haspopup={props.popup ? 'dialog' : undefined} data-sfx={props.sfx ?? (props.chosen === undefined ? undefined : 'choose')} onClick={(e) => props.onClick?.(e)}>{inside()}</button>
      }>
        <Card class={cls()} href={props.href}>{inside()}</Card>
      </Show>
    </div>
  );
}
