// The levels of a holiday as a board of their own. Christmas: an Advent calendar whose doors swing on a hinge, shut until
// solved and open for good once solved (an unsolved one swings open before its level starts). Easter: eggs hidden in a
// meadow that get painted. New Year: rockets in the night sky that go off. Carnival: masks on garlands. Halloween: a
// pumpkin patch whose pumpkins light up. The one-day holidays have four big pieces: hearts on Valentine's Day,
// tipped-over joke boxes on April Fools' Day. The next one glows. Four pieces in a row on a phone, eight where the board
// is wide (a container query, so it never asks for the layout).
import { A, useNavigate } from '@solidjs/router';
import { createMemo, createSignal, For, onCleanup, Show, type JSX } from 'solid-js';
import { HOLIDAY_LEVELS } from '../../crates/core/holidays.js';
import { holiday, holidaysOn, type HolidayId } from '../holiday';
import { Icon } from '../Icon';
import { calm } from '../motion';
import { HolidayEdge } from '../page/HolidayEdge';
import type { ListState } from '../server-list';
import { Pim } from '../ui/Pim';
import { Stars } from '../ui/Signs';
import type { AnyLevel, HubGame } from './game';
import { countText, pieceName, setName, t } from './holidays-strings';
import { t as hubText } from './strings';
import './holiday-board.css';

/** A level on a board: its number in the set and the day it opens ('YYYY-MM-DD'). */
export type BoardLevel = { id: string; n: number; day: string };
export type BoardSet = { holiday: HolidayId; year: number; from: string; to: string; levels: BoardLevel[] };
/** What a game tells of its holiday levels (web/src/<game>/ui/holidays.ts); the rest is in its HubGame. */
export type HubHolidays = {
  /** from the server, the newest holiday first */
  sets: () => BoardSet[];
  state: () => ListState;
  refresh: () => void;
  /** whether a level can be played at the date (testing mode opens all) */
  open: (l: AnyLevel, today: string) => boolean;
  href: (l: AnyLevel) => string;
  /** a sentence below the board: what the holiday's levels are */
  text: (holiday: HolidayId) => string;
};

export const totalOf = (h: HolidayId) => (HOLIDAY_LEVELS as Record<HolidayId, number>)[h];
export const solvedOf = (game: HubGame, s: BoardSet) => s.levels.filter((l) => game.done(l)).length;

/** The level of a set to play next: today's door while it is unsolved, else the first one that is open and unsolved. */
export function nextOf(game: HubGame, holidays: HubHolidays, s: BoardSet, today: string): BoardLevel | null {
  const waiting = s.levels.filter((l) => holidays.open(l, today) && !game.done(l));
  return (s.holiday === 'christmas' && waiting.find((l) => l.day === today)) || waiting[0] || null;
}

/** The order of the doors on the Advent calendar: scattered, as on a real one. */
export const DOOR_ORDER = [7, 15, 2, 21, 11, 18, 4, 23, 13, 1, 9, 16, 19, 6, 24, 10, 3, 14, 12, 20, 8, 17, 5, 22];
/** The colour of a door (1 to 4, tokens.css). */
export const doorColour = (n: number) => 1 + Math.floor(wobble(n, 8) * 4);

// a number from n, the same every time: tilts, jitter and colours
const wobble = (n: number, k: number) => { const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

type Rows = { cols: number; rows: number };
const NARROW: Rows = { cols: 4, rows: 6 }, WIDE: Rows = { cols: 8, rows: 3 };

/** Where the middle of piece n (1-24) is, in % of the board: rows that are off by half a piece, each a little out of line. */
export function placeOf(holiday: HolidayId, n: number, { cols, rows }: Rows): [number, number] {
  const col = (n - 1) % cols, row = Math.floor((n - 1) / cols), line = 100 / rows;
  if (holiday === 'carnival') return [((col + 0.5) / cols) * 100, (row + 0.38 + 0.2 * Math.sin((Math.PI * (col + 0.5)) / cols)) * line]; // hung on garlands
  const up = holiday === 'newyear' ? 0.28 : 0.05; // rockets stand at different heights
  return [((col + 0.5 + (row % 2) / 2) / (cols + 0.5)) * 100 + (wobble(n, 1) - 0.5) * 1.2, (row + 0.5 + (wobble(n, 2) - 0.5) * up) * line];
}

/** What the pieces lie on: tufts and flowers, stars, vines, garlands. */
function Ground(props: { holiday: HolidayId; on: Rows; class: string }) {
  const lines = Array.from({ length: props.on.rows }, (_, r) => r), bits = Array.from({ length: 16 }, (_, i) => i + 1);
  const y = (r: number, at: number) => ((r + at) / props.on.rows) * 100;
  switch (props.holiday) {
    case 'halloween': // curling vines
    case 'carnival': // garlands that sag in the middle
      return (
        <svg class={`ui-hb-ground ui-hb-lines ${props.class}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <For each={lines}>{(r) => <path d={props.holiday === 'halloween' ? `M${r % 2 ? 10 : 0} ${y(r, 0.62)}q11 5 22 0t22 0t22 0t22 0` : `M0 ${y(r, 0.12)}Q50 ${y(r, 0.56)} 100 ${y(r, 0.12)}`} />}</For>
        </svg>
      );
    case 'easter':
      return (
        <svg class={`ui-hb-ground ${props.class}`} aria-hidden="true">
          <For each={bits}>{(i) => (
            <svg x={`${wobble(i, 11) * 96}%`} y={`${wobble(i, 12) * 94}%`} width="24" height="24" overflow="visible">
              <path d="M2 24Q2 16 1 11Q5 17 6 24Z" fill="#66b34c" /><path d="M7 24Q8 14 11 8Q11 16 12 24Z" fill="#4f9a3c" />
              <Show when={i % 2}><path d="M17 13V23" stroke="#4f9a3c" stroke-width="2" /><For each={[0, 72, 144, 216, 288]}>{(a) => <circle cx="17" cy="9.6" r="2.4" fill={i % 4 === 1 ? '#fff' : '#ff9ecb'} transform={`rotate(${a} 17 13)`} />}</For><circle cx="17" cy="13" r="2" fill="#ffd24a" /></Show>
            </svg>
          )}</For>
        </svg>
      );
    case 'newyear':
      return <svg class={`ui-hb-ground ${props.class}`} aria-hidden="true"><For each={[...bits, ...bits.map((i) => i + 20)]}>{(i) => <circle cx={`${wobble(i, 11) * 100}%`} cy={`${wobble(i, 12) * 100}%`} r={0.7 + wobble(i, 13)} fill="#fff" opacity={0.35 + wobble(i, 14) * 0.5} />}</For></svg>;
    default:
      return null;
  }
}

// what is behind the doors of the Advent calendar
const TREATS = ['🎁', '⭐', '🕯️', '🍪', '🔔', '❄️', '🦌', '🧦', '🍬', '🎄', '⛄', '🌟'];

/** The piece of a holiday, drawn in a 48 x 48 box. done: lit up; c: its colour. */
export function Piece(props: { holiday: HolidayId; done: boolean; n: number }): JSX.Element {
  const hue = () => Math.round(wobble(props.n, 3) * 360);
  const c = () => `hsl(${hue()} 75% 62%)`;
  switch (props.holiday) {
    case 'easter':
      return (
        <svg class="ui-hb-piece" viewBox="0 0 48 48" aria-hidden="true">
          <g transform={`rotate(${Math.round((wobble(props.n, 5) - 0.5) * 40)} 24 30)`}>
            <path d="M24 3C34 3 41 19 41 30C41 40 33 46 24 46C15 46 7 40 7 30C7 19 14 3 24 3Z" fill={props.done ? c() : '#f5f0e6'} stroke={props.done ? 'rgba(0,0,0,0.25)' : '#c9bfae'} stroke-width="1.5" />
            <Show when={props.done}>
              <path d="M10 17L14 13.5L18 17L22 13.5L26 17L30 13.5L34 17L37 14.5" fill="none" stroke="#fff" stroke-width="2.4" />
              <path d="M8.5 38L13 42L18 38L23 42L28 38L33 42L39 38" fill="none" stroke={`hsl(${(hue() + 150) % 360} 70% 38%)`} stroke-width="2.2" />
            </Show>
          </g>
          {/* the grass it hides in */}
          <path d="M2 48C4 41 5 38 8 34C8 39 9 43 11 48ZM9 48C11 42 13 39 16 37C15 41 16 44 18 48ZM30 48C32 43 33 40 36 37C36 41 37 44 39 48ZM37 48C39 41 42 37 46 35C44 40 44 44 46 48Z" fill="#66b34c" />
        </svg>
      );
    case 'valentine':
      return (
        <svg class="ui-hb-piece" viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 43C10 33 3 25 3 16C3 9 8 4 14.5 4C19 4 22 7 24 10C26 7 29 4 33.5 4C40 4 45 9 45 16C45 25 38 33 24 43Z"
            fill={props.done ? '#e8395f' : 'rgba(255,255,255,0.08)'} stroke={props.done ? '#ff9ab4' : '#ff8fb1'} stroke-width="2" stroke-dasharray={props.done ? undefined : '4 3'} />
          <Show when={props.done}><ellipse cx="14" cy="13" rx="4" ry="2.6" fill="#fff" opacity="0.45" transform="rotate(-30 14 13)" /></Show>
        </svg>
      );
    case 'halloween':
      return (
        <svg class="ui-hb-piece" viewBox="0 0 48 48" aria-hidden="true">
          <path d="M23 13C23 8 25 5 29 4" stroke="#6f9334" stroke-width="3.5" fill="none" stroke-linecap="round" />
          <ellipse cx="14" cy="28" rx="11" ry="15" fill={props.done ? '#e8761c' : '#6b5644'} />
          <ellipse cx="34" cy="28" rx="11" ry="15" fill={props.done ? '#e8761c' : '#6b5644'} />
          <ellipse cx="24" cy="28" rx="13" ry="16.5" fill={props.done ? '#f59a2e' : '#7d6550'} />
          <Show when={props.done}>
            <path d="M10 20L15 14L18 20ZM38 20L33 14L30 20Z" fill="#ffe27a" />
            <path d="M9 34Q24 47 39 34L34 36L29 34.5L24 37L19 34.5L14 36Z" fill="#ffe27a" />
          </Show>
        </svg>
      );
    case 'newyear':
      return (
        <svg class="ui-hb-piece" viewBox="0 0 48 48" aria-hidden="true">
          <Show when={props.done} fallback={
            <g>{/* a rocket on its stick, waiting */}
              <path d="M24 33V47" stroke="#b08a5a" stroke-width="1.6" />
              <path d="M19 27L15 34L19 32Z M29 27L33 34L29 32Z" fill={`hsl(${(hue() + 180) % 360} 55% 55%)`} />
              <rect x="19" y="12" width="10" height="21" rx="1.5" fill={c()} />
              <path d="M19 18H29 M19 25H29" stroke="rgba(255,255,255,0.55)" stroke-width="1.6" />
              <path d="M19 12L24 3L29 12Z" fill="#e9ecf5" />
            </g>
          }>
            {/* gone off: a burst of sparks */}
            <g class="ui-hb-burst">
              <circle cx="24" cy="24" r="6" fill={c()} opacity="0.35" />
              <For each={Array.from({ length: 12 }, (_, k) => k)}>{(k) => {
                const a = (k / 12) * 2 * Math.PI + wobble(props.n, 6), r = k % 2 ? 17 : 22;
                const x = 24 + Math.cos(a) * r, y = 24 + Math.sin(a) * r;
                return <>
                  <path d={`M${24 + Math.cos(a) * 7} ${24 + Math.sin(a) * 7}L${x} ${y}`} stroke={k % 3 ? c() : '#fff3c4'} stroke-width="1.6" stroke-linecap="round" />
                  <circle cx={x} cy={y} r="1.9" fill={k % 3 ? '#fff3c4' : c()} />
                </>;
              }}</For>
            </g>
          </Show>
        </svg>
      );
    case 'carnival':
      return (
        <svg class="ui-hb-piece" viewBox="0 0 48 48" aria-hidden="true">
          <Show when={props.done}><path d="M37 15C41 6 46 4 47 3C45 8 44 12 40 17Z" fill={`hsl(${(hue() + 120) % 360} 80% 60%)`} /></Show>
          <path fill-rule="evenodd" d="M3 19C3 13 10 11 24 15C38 11 45 13 45 19C45 31 37 37 30 33C27 31 26 29 24 29C22 29 21 31 18 33C11 37 3 31 3 19Z M10 21C12 18 17 18 19 21C17 24 12 24 10 21Z M29 21C31 18 36 18 38 21C36 24 31 24 29 21Z"
            fill={props.done ? c() : '#5d5866'} stroke={props.done ? '#ffd166' : '#8a8494'} stroke-width="1.4" />
        </svg>
      );
    default: // April Fools' Day: a joke box
      return (
        <svg class="ui-hb-piece" viewBox="0 0 48 48" aria-hidden="true">
          <rect x="7" y="17" width="34" height="27" rx="3" fill={props.done ? c() : '#6f7c84'} stroke="rgba(0,0,0,0.3)" stroke-width="1.4" />
          <rect x="5" y={props.done ? 6 : 12} width="38" height="7" rx="2" fill={props.done ? `hsl(${(hue() + 40) % 360} 75% 55%)` : '#89969e'} transform={props.done ? 'rotate(-18 8 12)' : undefined} />
          <Show when={props.done}><path d="M24 17C21 14 27 12 24 9C21 6 27 4 24 1" stroke="#ffd166" stroke-width="2" fill="none" /></Show>
        </svg>
      );
  }
}

type InSet = { set: BoardSet; game: HubGame; holidays: HubHolidays; today: string };

function Slot(props: InSet & { n: number; level?: BoardLevel; next: boolean }) {
  const h = props.set.holiday, door = h === 'christmas', few = totalOf(h) <= 4;
  const open = () => !!props.level && props.holidays.open(props.level, props.today);
  const result = () => (props.level ? props.game.result(props.level) : null);
  const label = () => {
    const name = pieceName(h, props.n), r = result();
    if (!open()) return door ? t('doorLocked', { n: props.n }) : `${name}: ${t('coming')}`;
    return [name, props.game.tier(props.level!).name, props.next && hubText('nextUp'), r && t('solved'), r && hubText(r.tip ? 'starsTip' : 'stars', { n: r.stars }),
      r?.first && props.game.badges.first, r?.second && props.game.badges.second].filter(Boolean).join(', ');
  };
  const tilt = () => (h === 'aprilfools' ? (wobble(props.n, 4) - 0.5) * 50 : h === 'halloween' ? (wobble(props.n, 4) - 0.5) * 12 : 0);
  const style = () => {
    const [x, y] = placeOf(h, props.n, NARROW), [wx, wy] = placeOf(h, props.n, WIDE), px = (v: number) => `${v.toFixed(2)}%`;
    return {
      ...(door || few ? {} : { '--x': px(x), '--y': px(y), '--wx': px(wx), '--wy': px(wy) }),
      ...(tilt() ? { '--tilt': `${Math.round(tilt())}deg` } : {}),
      ...(h === 'halloween' ? { '--size': (0.88 + wobble(props.n, 7) * 0.16).toFixed(2) } : {}), // pumpkins big and small
      ...(door ? { '--door-top': `var(--ui-door-${doorColour(props.n)}-top)`, '--door-bottom': `var(--ui-door-${doorColour(props.n)}-bottom)` } : {}),
    };
  };
  const stars = () => <Show when={result()}>{(r) => <span class="ui-hb-stars" data-badge={r().second ? 'second' : r().first ? 'first' : undefined}><Stars n={r().stars} tip={r().tip} size={few ? 18 : 13} /></span>}</Show>;
  // an Advent door not solved yet swings open first, then its level starts
  const navigate = useNavigate();
  const [opening, setOpening] = createSignal(false);
  let timer = 0;
  onCleanup(() => clearTimeout(timer));
  const onClick = (e: MouseEvent) => {
    if (!door || result() || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || calm()) return;
    e.preventDefault();
    if (opening()) return;
    setOpening(true);
    timer = window.setTimeout(() => navigate(props.holidays.href(props.level)), 650);
  };
  const body = () => (door ? (
    <>
      <Show when={result() || opening()}><span class="ui-hb-treat" aria-hidden="true">{TREATS[(props.n * 5) % TREATS.length]}</span></Show>
      <Show when={result()} fallback={<span class="ui-hb-leaf"><b>{props.n}</b><Show when={open()} fallback={<Icon name="lock" class="ui-i" />}><i class="ui-hb-knob" /></Show></span>}>
        <b>{props.n}</b>{stars()}
      </Show>
    </>
  ) : (
    <>
      <span class="ui-hb-thing"><Piece holiday={h} done={!!result()} n={props.n} /><b>{props.n}</b></span>
      <span class="ui-hb-under">{stars()}<Show when={props.next}>{t('next')}</Show></span>
    </>
  ));
  return (
    <Show when={open()} fallback={<span class="ui-hb-slot" data-state="locked" style={style()} title={label()} aria-label={label()} role="img">{body()}</span>}>
      <A class="ui-hb-slot" classList={{ 'ui-hb-opening': opening() }} data-state={result() ? 'done' : props.next ? 'next' : 'open'} style={style()} href={props.holidays.href(props.level)} title={label()} aria-label={label()} onClick={onClick}>{body()}</A>
    </Show>
  );
}

/** A holiday's levels as its board, with its name and how many are solved. `today`: this device's date 'YYYY-MM-DD'. */
export function HolidayBoard(props: InSet) {
  const key = () => `${props.set.holiday}-${props.set.year}`;
  const next = createMemo(() => nextOf(props.game, props.holidays, props.set, props.today)?.n);
  return (
    // drawn anew for another holiday: its pieces are another shape
    <Show when={key()} keyed>{(id) => {
      const h = props.set.holiday, total = totalOf(h), few = total <= 4;
      const byN = createMemo(() => new Map(props.set.levels.map((l) => [l.n, l])));
      const order = h === 'christmas' ? DOOR_ORDER : Array.from({ length: total }, (_, i) => i + 1);
      return (
        <section class="ui-card ui-holiday-board" data-holiday={h} aria-labelledby={`holiday-${id}`}>
          <HolidayEdge on={holidaysOn() ? h : null} />
          <Show when={holiday() === h}><span class="ui-hb-pim"><Pim size={76} motion="bob" /></span></Show>
          <div class="ui-hb-head">
            <h2 id={`holiday-${id}`} tabIndex={-1}>{setName(props.set)}</h2>
            <span>{h === 'christmas' ? t('n', { n: solvedOf(props.game, props.set), total }) : countText(h, solvedOf(props.game, props.set), total)}</span>
          </div>
          <div class="ui-hb-room">
            <div class={`ui-hb ${h === 'christmas' ? 'ui-hb-doors' : few ? 'ui-hb-few' : 'ui-hb-free'}`}>
              <Show when={!few}><Ground holiday={h} on={NARROW} class="ui-hb-narrow" /><Ground holiday={h} on={WIDE} class="ui-hb-wide" /></Show>
              <For each={order}>{(n) => <Slot {...props} n={n} level={byN().get(n)} next={next() === n} />}</For>
            </div>
          </div>
        </section>
      );
    }}</Show>
  );
}
