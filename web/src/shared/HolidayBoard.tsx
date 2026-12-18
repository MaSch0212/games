// The holiday levels as a board of their own for each holiday. Christmas: an Advent calendar whose doors swing on a
// hinge, shut until solved (dimmer until their day) and wide open with a treat behind once solved (an unsolved one
// swings open before its level starts). Easter: eggs hidden in a meadow that get painted. New Year: rockets in the
// night sky that go off. Carnival: masks on garlands. Halloween: a pumpkin patch whose pumpkins light up. The one-day
// holidays have four big pieces: hearts on Valentine's Day, tipped-over joke boxes on April Fools' Day. Shared by the
// games: each passes its own set of levels, its progress (solved, badges, stars) and where a level is played.
import { A, useNavigate } from '@solidjs/router';
import { createMemo, createSignal, For, Show, type JSX } from 'solid-js';
import { HOLIDAY_LEVELS } from '../sokoban/core/holidays.js';
import { HOLIDAY_ICON, type HolidayId } from './holiday';
import { createI18n } from './i18n';

const { t, lang } = createI18n({
  en: {
    flawless: 'Flawless', optimal: 'Optimal', holidayLevel: 'Level {n}', holidayDoor: 'Door {n}',
    holidayLevels: '{name}: holiday levels', adventTitle: '{name}: Advent calendar', holidaySolved: '{n} / {total} solved',
    holidayDone: 'solved', holidayComing: 'still being prepared', holidayDoorLocked: 'Door {n} opens on {n} December',
    holidayFrom: 'From {date}.',
    'holiday.christmas': 'Christmas', 'holiday.newyear': 'New Year', 'holiday.easter': 'Easter', 'holiday.carnival': 'Carnival',
    'holiday.valentine': "Valentine's Day", 'holiday.halloween': 'Halloween', 'holiday.aprilfools': "April Fools' Day",
  },
  de: {
    flawless: 'Makellos', optimal: 'Optimal', holidayLevel: 'Level {n}', holidayDoor: 'Türchen {n}',
    holidayLevels: '{name}: Feiertags-Level', adventTitle: '{name}: Adventskalender', holidaySolved: '{n} / {total} gelöst',
    holidayDone: 'gelöst', holidayComing: 'wird noch vorbereitet', holidayDoorLocked: 'Türchen {n} öffnet am {n}. Dezember',
    holidayFrom: 'Ab {date}.',
    'holiday.christmas': 'Weihnachten', 'holiday.newyear': 'Silvester', 'holiday.easter': 'Ostern', 'holiday.carnival': 'Karneval',
    'holiday.valentine': 'Valentinstag', 'holiday.halloween': 'Halloween', 'holiday.aprilfools': '1. April',
  },
});
const formatDate = (date: string) => {
  try { return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z')); } catch { return date; }
};

/** A level on a board: its number in the set and the day it opens ('YYYY-MM-DD'). */
export type BoardLevel = { id: string; n: number; day: string };
export type BoardSet<L extends BoardLevel = BoardLevel> = { holiday: HolidayId; year: number; from: string; to: string; levels: L[] };
/** What the board needs of a game. */
export type BoardGame<L extends BoardLevel = BoardLevel> = {
  /** Whether the level can be played at the date (testing mode opens all). */
  isOpen: (l: L, today: string) => boolean;
  done: (l: L) => boolean;
  flawless: (l: L) => boolean;
  optimal: (l: L) => boolean;
  /** The stars of a solved level, drawn the game's way. */
  stars: (l: L) => JSX.Element;
  href: (l: L) => string;
  /** The line under the title: what the holiday's levels are (per game: Sokoban's count on the leaderboard). */
  text: (holiday: HolidayId) => string;
};

/** The order of the doors on the Advent calendar: scattered, as on a real one. */
export const DOOR_ORDER = [7, 15, 2, 21, 11, 18, 4, 23, 13, 1, 9, 16, 19, 6, 24, 10, 3, 14, 12, 20, 8, 17, 5, 22];

// a number from n, the same every time: tilts, jitter and colours
const wobble = (n: number, k: number) => { const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

/** Where piece n (1-24) sits, in % of the board, for the boards that are not a grid; null: a grid. */
function placeOf(holiday: HolidayId, n: number): [number, number] | null {
  const i = n - 1;
  switch (holiday) {
    case 'newyear': { // rockets at different heights in the sky
      const col = i % 8, row = Math.floor(i / 8);
      return [7 + col * 12.3 + (row % 2 ? 3 : -1) + (wobble(n, 1) - 0.5) * 3, 18 + row * 31 + (wobble(n, 2) - 0.5) * 14];
    }
    case 'halloween': { // a pumpkin patch: along three vines, big and small, none in line
      const col = i % 8, row = Math.floor(i / 8);
      return [6 + col * 12 + (row % 2 ? 4 : -1) + (wobble(n, 1) - 0.5) * 4, 22 + row * 30 + Math.sin(col * 1.3 + row * 2) * 5 + (wobble(n, 2) - 0.5) * 8];
    }
    case 'easter': { // eggs hidden all over a meadow: rows that are off by half an egg, each a little out of line
      const col = i % 8, row = Math.floor(i / 8);
      return [6 + col * 12 + (row % 2 ? 5 : 0) + (wobble(n, 1) - 0.5) * 3, 19 + row * 31 + (wobble(n, 2) - 0.5) * 12];
    }
    case 'carnival': { // three garlands that sag in the middle
      const col = i % 8, row = Math.floor(i / 8);
      return [6.25 + col * 12.5, 15 + row * 33 + Math.sin(Math.PI * (col + 0.5) / 8) * 9];
    }
    default:
      return null;
  }
}

// what is behind the doors of the Advent calendar
const TREATS = ['🎁', '⭐', '🕯️', '🍪', '🔔', '❄️', '🦌', '🧦', '🍬', '🎄', '⛄', '🌟'];

/** The piece of a holiday, drawn in a 48 x 48 box. done: lit up; c: its colour. */
function Piece(props: { holiday: HolidayId; done: boolean; n: number }): JSX.Element {
  const hue = () => Math.round(wobble(props.n, 3) * 360);
  const c = () => `hsl(${hue()} 75% 62%)`;
  switch (props.holiday) {
    case 'easter':
      return (
        <svg class="hb-piece" viewBox="0 0 48 48" aria-hidden="true">
          <g transform={`rotate(${Math.round((wobble(props.n, 5) - 0.5) * 40)} 24 30)`}>
            <path d="M24 3C34 3 41 19 41 30C41 40 33 46 24 46C15 46 7 40 7 30C7 19 14 3 24 3Z" fill={props.done ? c() : '#f5f0e6'} stroke={props.done ? 'rgba(0,0,0,0.25)' : '#c9bfae'} stroke-width="1.5" />
            <Show when={props.done}>
              <path d="M8.5 24L13 20L17.5 24L22 20L26.5 24L31 20L35.5 24L39.5 20.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" />
              <path d="M8 33L13 37L18 33L23 37L28 33L33 37L38 33" fill="none" stroke={`hsl(${(hue() + 150) % 360} 80% 45%)`} stroke-width="2.2" stroke-linejoin="round" />
              <circle cx="18" cy="12" r="2" fill="#fff" opacity="0.8" /><circle cx="29" cy="12" r="2" fill="#fff" opacity="0.8" />
            </Show>
          </g>
          {/* the grass it hides in */}
          <path d="M2 48C4 41 5 38 8 34C8 39 9 43 11 48Z M9 48C11 40 13 36 16 32C15 38 16 43 18 48Z M30 48C32 42 33 37 36 33C36 39 37 43 39 48Z M37 48C39 41 42 37 46 35C44 40 44 44 46 48Z M16 48C18 44 20 42 23 40C22 43 23 46 25 48Z"
            fill="#4f9a3c" />
        </svg>
      );
    case 'valentine':
      return (
        <svg class="hb-piece" viewBox="0 0 48 48" aria-hidden="true">
          <path d="M24 43C10 33 3 25 3 16C3 9 8 4 14.5 4C19 4 22 7 24 10C26 7 29 4 33.5 4C40 4 45 9 45 16C45 25 38 33 24 43Z"
            fill={props.done ? '#e8395f' : 'rgba(255,255,255,0.08)'} stroke={props.done ? '#ff9ab4' : '#ff8fb1'} stroke-width="2" stroke-dasharray={props.done ? undefined : '4 3'} />
          <Show when={props.done}><ellipse cx="14" cy="13" rx="4" ry="2.6" fill="#fff" opacity="0.45" transform="rotate(-30 14 13)" /></Show>
        </svg>
      );
    case 'halloween':
      return (
        <svg class="hb-piece" viewBox="0 0 48 48" aria-hidden="true">
          <path d="M23 10C23 6 25 4 28 3" stroke="#5b7a2a" stroke-width="3" fill="none" stroke-linecap="round" />
          <ellipse cx="15" cy="28" rx="11" ry="15" fill={props.done ? '#e8761c' : '#6b5644'} />
          <ellipse cx="33" cy="28" rx="11" ry="15" fill={props.done ? '#e8761c' : '#6b5644'} />
          <ellipse cx="24" cy="28" rx="12" ry="16" fill={props.done ? '#f59a2e' : '#7d6550'} />
          <Show when={props.done}>
            <path d="M14 24L19 19L22 25Z M34 24L29 19L26 25Z" fill="#ffe27a" />
            <path d="M13 31Q24 42 35 31L31 33L28 31L24 34L20 31L17 33Z" fill="#ffe27a" />
          </Show>
        </svg>
      );
    case 'newyear':
      return (
        <svg class="hb-piece" viewBox="0 0 48 48" aria-hidden="true">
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
            <g class="hb-burst">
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
        <svg class="hb-piece" viewBox="0 0 48 48" aria-hidden="true">
          <Show when={props.done}><path d="M37 15C41 6 46 4 47 3C45 8 44 12 40 17Z" fill={`hsl(${(hue() + 120) % 360} 80% 60%)`} /></Show>
          <path fill-rule="evenodd" d="M3 19C3 13 10 11 24 15C38 11 45 13 45 19C45 31 37 37 30 33C27 31 26 29 24 29C22 29 21 31 18 33C11 37 3 31 3 19Z M10 21C12 18 17 18 19 21C17 24 12 24 10 21Z M29 21C31 18 36 18 38 21C36 24 31 24 29 21Z"
            fill={props.done ? c() : '#5d5866'} stroke={props.done ? '#ffd166' : '#8a8494'} stroke-width="1.4" />
        </svg>
      );
    default: // April Fools' Day: a joke box
      return (
        <svg class="hb-piece" viewBox="0 0 48 48" aria-hidden="true">
          <rect x="7" y="17" width="34" height="27" rx="3" fill={props.done ? c() : '#6f7c84'} stroke="rgba(0,0,0,0.3)" stroke-width="1.4" />
          <rect x="5" y={props.done ? 6 : 12} width="38" height="7" rx="2" fill={props.done ? `hsl(${(hue() + 40) % 360} 75% 55%)` : '#89969e'} transform={props.done ? 'rotate(-18 8 12)' : undefined} />
          <Show when={props.done}><path d="M24 17C21 14 27 12 24 9C21 6 27 4 24 1" stroke="#ffd166" stroke-width="2" fill="none" /></Show>
        </svg>
      );
  }
}

function Slot<L extends BoardLevel>(props: { holiday: HolidayId; n: number; level: L | undefined; today: string; game: BoardGame<L> }) {
  const place = placeOf(props.holiday, props.n);
  const open = () => !!props.level && props.game.isOpen(props.level, props.today);
  const done = () => !!props.level && props.game.done(props.level);
  const christmas = props.holiday === 'christmas';
  const label = () => {
    const what = christmas ? t('holidayDoor', { n: props.n }) : t('holidayLevel', { n: props.n });
    if (open()) return done() ? `${what}: ${[t('holidayDone'), flawless() && t('flawless'), optimal() && t('optimal')].filter(Boolean).join(', ')}` : what;
    return christmas ? t('holidayDoorLocked', { n: props.n }) : `${what}: ${t('holidayComing')}`;
  };
  const tilt = () => {
    if (props.holiday === 'aprilfools') return Math.round((wobble(props.n, 4) - 0.5) * 50) + (props.n % 5 === 0 ? 180 : 0);
    if (props.holiday === 'halloween') return Math.round((wobble(props.n, 4) - 0.5) * 24);
    return 0;
  };
  const style = () => ({
    ...(place ? { left: `${place[0]}%`, top: `${place[1]}%` } : {}),
    '--tilt': `${tilt()}deg`,
    // Halloween: pumpkins big and small; Christmas: each door its own colour
    ...(props.holiday === 'halloween' ? { '--size': (0.78 + wobble(props.n, 7) * 0.42).toFixed(2) } : {}),
    ...(christmas ? { '--door': ['#b3263a', '#1f6b45', '#c08a2e', '#8c1d2d', '#2a5a8a', '#6e3a8c'][Math.floor(wobble(props.n, 8) * 6)] } : {}),
  });
  // the badges as a glow around the stars: gold for Flawless, blue for Optimal (calmer than badges on a busy board)
  const flawless = () => done() && props.game.flawless(props.level!);
  const optimal = () => done() && props.game.optimal(props.level!);
  const stars = () => (
    <Show when={done()}>
      <span class="hb-stars" classList={{ flawless: flawless() && !optimal(), optimal: optimal() }}>{props.game.stars(props.level!)}</span>
    </Show>
  );
  const body = () => (christmas ? (
    <>
      <span class="adv-inside" aria-hidden="true"><span class="adv-n">{props.n}</span><span class="adv-treat">{TREATS[(props.n * 5) % TREATS.length]}</span>{stars()}</span>
      <span class="adv-door"><span class="hb-n">{props.n}</span></span>
    </>
  ) : (
    <>
      <Piece holiday={props.holiday} done={done()} n={props.n} />
      <span class="hb-n">{props.n}</span>
      {stars()}
    </>
  ));
  const today = () => christmas && props.level?.day === props.today;
  // an Advent door not solved yet swings open first, then its level starts
  const navigate = useNavigate();
  const [opening, setOpening] = createSignal(false);
  const href = () => props.game.href(props.level!);
  function onClick(e: MouseEvent) {
    if (!christmas || done() || e.ctrlKey || e.metaKey || e.shiftKey || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    if (opening()) return;
    setOpening(true);
    setTimeout(() => navigate(href()), 650);
  }
  return (
    <Show when={open()} fallback={<span class="hb-slot locked" style={style()} title={label()} aria-label={label()} role="img">{body()}</span>}>
      <A class="hb-slot" classList={{ done: done(), today: today(), opening: opening() }} style={style()} href={href()} title={label()} aria-label={label()} onClick={onClick}>{body()}</A>
    </Show>
  );
}

/** A holiday's 24 levels as its board, with a title and how many are solved. today: this device's date 'YYYY-MM-DD'. */
export function HolidayBoard<L extends BoardLevel>(props: { set: BoardSet<L>; today: string; head?: JSX.Element; game: BoardGame<L> }) {
  const byN = createMemo(() => new Map(props.set.levels.map((l) => [l.n, l])));
  const solved = () => props.set.levels.filter((l) => props.game.done(l)).length;
  const count = () => (HOLIDAY_LEVELS as Record<HolidayId, number>)[props.set.holiday];
  const order = () => (props.set.holiday === 'christmas' ? DOOR_ORDER : Array.from({ length: count() }, (_, i) => i + 1));
  const name = () => `${t('holiday.' + props.set.holiday)} ${props.set.year}`;
  const absolute = () => placeOf(props.set.holiday, 1) != null;
  return (
    <section class="holiday-levels" data-holiday={props.set.holiday} aria-labelledby={`hb-${props.set.holiday}-${props.set.year}`}>
      {props.head}
      <div class="hl-head">
        <h2 id={`hb-${props.set.holiday}-${props.set.year}`}><span aria-hidden="true">{HOLIDAY_ICON[props.set.holiday]}</span>{' '}
          {props.set.holiday === 'christmas' ? t('adventTitle', { name: name() }) : t('holidayLevels', { name: name() })}</h2>
        <span class="small hl-count">{t('holidaySolved', { n: solved(), total: count() })}</span>
      </div>
      <p class="small hl-text">{props.game.text(props.set.holiday)}</p>
      <Show when={props.set.holiday !== 'christmas' && props.today < props.set.from}>
        <p class="small hl-text">{t('holidayFrom', { date: formatDate(props.set.from) })}</p>
      </Show>
      {/* drawn anew for another holiday (the past holidays on Challenges, Holidays switch them): its pieces are another shape */}
      <Show when={`${props.set.holiday}-${props.set.year}`} keyed>{(_key) => (
      <div class="hb-board" classList={{ [`hb-${props.set.holiday}`]: true, 'hb-free': absolute(), 'hb-few': count() <= 4 }}>
        <Show when={props.set.holiday === 'halloween'}>
          <svg class="hb-garlands hb-vines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <For each={[0, 1, 2]}>{(r) => <path d={`M0 ${30 + r * 30} C12 ${22 + r * 30} 20 ${38 + r * 30} 33 ${30 + r * 30} S55 ${22 + r * 30} 66 ${32 + r * 30} S88 ${24 + r * 30} 100 ${30 + r * 30}`} />}</For>
          </svg>
        </Show>
        <Show when={props.set.holiday === 'carnival'}>
          <svg class="hb-garlands" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <For each={[0, 1, 2]}>{(r) => <path d={`M0 ${15 + r * 33 - 4} Q50 ${15 + r * 33 + 14} 100 ${15 + r * 33 - 4}`} />}</For>
          </svg>
        </Show>
        <For each={order()}>{(n) => <Slot holiday={props.set.holiday} n={n} level={byN().get(n)} today={props.today} game={props.game} />}</For>
      </div>
      )}</Show>
    </section>
  );
}
