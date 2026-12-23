// One day of a daily week. What it is (solved, open, still to come) and what stands on it are the same in every game;
// the game draws what it lies on: a crate, a bubble, a cell of a comb.
import { A } from '@solidjs/router';
import { Show, type JSX } from 'solid-js';
import { formatDate } from '../../crates/dates';
import { Icon } from '../Icon';
import { Pim } from '../ui/Pim';
import { Badges, Stars } from '../ui/Signs';
import { t } from './daily-strings';
import type { HubGame, LevelResult, LevelTier } from './game';
import { Dots } from './LevelTile';
import './level-tile.css';
import './day.css';

/** open: can be played, today's too; none: the server has no level for it (yet, when it is today's) */
export type DayState = 'solved' | 'open' | 'locked' | 'none';
export type Day = {
  date: string; index: number; state: DayState; today: boolean;
  href?: string; tier?: LevelTier; result?: LevelResult | null; badges: HubGame['badges'];
  /** solved, but after its day */
  late?: boolean;
  /** solved just now: shown happening, once */
  fresh?: boolean;
};

/** What is read out: "Monday 21 December: Hard, 3 of 3 stars, Flawless, Solved later". */
export function dayLabel(d: Day): string {
  const r = d.result, solved = d.state === 'solved';
  const says = [
    d.tier?.name,
    solved && r && t(r.tip ? 'starsTip' : 'stars', { n: r.stars }), solved && r?.first && d.badges.first, solved && r?.second && d.badges.second,
    solved ? t(d.late ? 'day.late' : 'day.onTime') : t(d.state === 'none' && d.today ? 'day.making' : `day.${d.state}`),
  ];
  return `${formatDate(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}: ${says.filter(Boolean).join(', ')}`;
}

/** A day's place in the week: a link while its level can be played. `children`: what the game draws, with a DayFace on it. */
export function DayBox(props: { day: Day; class: string; children: JSX.Element }) {
  const said = () => ({
    class: `ui-day ${props.class}`, 'data-state': props.day.state, 'data-day': props.day.index, 'data-today': props.day.today ? '' : undefined, 'data-fresh': props.day.fresh ? '' : undefined,
    'aria-label': dayLabel(props.day), title: dayLabel(props.day),
  });
  return (
    <Show when={props.day.href} fallback={<div {...said()} role="img">{props.children}</div>}>
      {(href) => <A {...said()} href={href()} aria-current={props.day.today ? 'date' : undefined}>{props.children}</A>}
    </Show>
  );
}

/** The day's name and number, its stars, difficulty or lock, its badges; Pim on today's while it is open. */
export const DayFace = (props: { day: Day }) => (
  <>
    <span class="ui-day-face">
      <span class="ui-day-name">{formatDate(props.day.date, { weekday: 'short' })}</span>
      <b>{+props.day.date.slice(8)}</b>
      <span class="ui-day-sign">
        <Show when={props.day.state === 'solved' && props.day.result} fallback={
          <Show when={props.day.state === 'open' && props.day.tier} fallback={props.day.state === 'locked' ? <Icon name="lock" class="ui-i" /> : '–'}>{(x) => <Dots tier={x()} />}</Show>
        }>{(r) => <Stars n={r().stars} tip={r().tip} size={13} />}</Show>
      </span>
    </span>
    <Show when={props.day.state === 'solved' && props.day.result}>{(r) => (
      <span class="ui-day-badges">
        <Show when={!r().tip} fallback={<span class="ui-day-tip"><Icon name="lightbulb" class="ui-i" /></span>}><Badges first={r().first ? props.day.badges.first : undefined} second={r().second ? props.day.badges.second : undefined} size={18} /></Show>
      </span>
    )}</Show>
    <Show when={props.day.state === 'solved' && props.day.late}><span class="ui-day-late"><Icon name="clock" class="ui-i" /></span></Show>
    {/* drawn twice as large as shown: the week is enlarged on larger screens */}
    <Show when={props.day.today && (props.day.state !== 'solved' || props.day.fresh)}><span class="ui-day-pim"><Pim size={96} outfit="worn" /></span></Show>
  </>
);
