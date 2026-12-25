// What a holiday puts on the edge of a page's first card (Card's `edge`), and the lights along the top at Christmas.
// The pictures are patterns repeated along the card, so they fit every width and are never stretched. They are only
// looked at: no button and no number lies under them (docs/ui-style.md, Holidays).
import { createUniqueId, For, Show, type JSX } from 'solid-js';
import { bladeOf, GRASS, wobble } from '../grass';
import { holiday, type HolidayId } from '../holiday';
import './holiday-edge.css';

const heart = 'M0 3C-7-3-5-8-2-8Q0-8 0-6Q0-8 2-8C5-8 7-3 0 3Z';
const star = 'M0-7L1.9-2.3L6.9-2L3-1.2L4.3 6L0 3.2L-4.3 6L-3-1.2L-6.9-2L-1.9-2.3Z';

const Flower = (props: { x: number; y: number; c: string; s?: number }) => (
  <g transform={`translate(${props.x} ${props.y}) scale(${props.s ?? 1})`}>
    <path d="M0 0V11" stroke="#4f9a3c" stroke-width="2" />
    <For each={[0, 72, 144, 216, 288]}>{(a) => <circle cy="-4.2" r="3" fill={props.c} transform={`rotate(${a})`} />}</For>
    <circle r="2.6" fill="#ffd24a" />
  </g>
);
const Egg = (props: { x: number; y: number; s: number; c: string; tilt?: number }) => (
  <g transform={`translate(${props.x} ${props.y}) scale(${props.s}) rotate(${props.tilt ?? 10})`}>
    <path d="M0-22C8-22 13-9 13-1C13 8 7 13 0 13C-7 13-13 8-13-1C-13-9-8-22 0-22Z" fill={props.c} stroke="rgba(0,0,0,.25)" stroke-width="1.5" />
    <path d="M-12-4L-8-8L-4-4L0-8L4-4L8-8L12-4" fill="none" stroke="#fff" stroke-width="2.2" />
  </g>
);
/** A tuft of grass `w` px wide and up to `h` px high that begins at `at` (% of the width) and stands on y = `y`; `children`: what grows and lies in it, from its left end. */
const Tuft = (props: { at: number; w: number; h: number; y: number; children?: JSX.Element }) => (
  <svg x={`${props.at}%`} y={props.y} overflow="visible">
    <For each={Array.from({ length: Math.round(props.w / 5) }, (_, i) => i)}>{(i) => <path d={bladeOf(i * 5 + 2.5, 0, props.h * (0.45 + wobble(i + props.at, 1) * 0.55), (wobble(i + props.at, 2) - 0.5) * 8)} fill={GRASS[i % 3]} />}</For>
    {props.children}
  </svg>
);

// each: how wide one piece is, and its picture; the card's top edge is at y = 24, the lowest line at y = 38; the
// title's buttons end 16 above the card, so nothing but a leaf's tip goes higher than y = 8
const EDGE: Partial<Record<HolidayId, { w: number; art: () => JSX.Element }>> = {
  christmas: { w: 122, art: () => (
    <>
      <path d="M0 27Q8 34 17 28Q24 25 30 32Q37 39 44 30Q52 25 62 29Q70 36 78 29Q87 25 93 31Q99 37 105 30Q113 25 122 27V17H0Z" fill="#b9d2ec" />
      <path d="M0 18Q14 11 31 16Q47 11 62 16Q78 12 92 16Q108 11 122 18V25Q113 23 105 28Q99 35 93 29Q87 23 78 27Q70 34 62 27Q52 23 44 28Q37 37 30 30Q24 23 17 26Q8 32 0 25Z" fill="#fff" />
    </>
  ) },
  newyear: { w: 120, art: () => (
    <>
      <path d="M0 18Q30 30 60 18Q90 30 120 18" fill="none" stroke="#c9a24a" stroke-width="1.4" />
      <For each={[[15, 23, '#ffd24a'], [45, 23, '#e8ebf3'], [75, 23, '#8fd0ff'], [105, 23, '#ffd24a']] as const}>{([x, y, c]) => <path d={star} transform={`translate(${x} ${y + 5})`} fill={c} stroke="rgba(0,0,0,.3)" stroke-width=".7" />}</For>
    </>
  ) },
  carnival: { w: 128, art: () => (
    <g fill="none" stroke-width="4" stroke-linecap="round">
      <path d="M-4 22Q12 10 28 22T60 22T92 22T124 22T156 22" stroke="#ff5fa2" />
      <path d="M-20 22Q-4 34 12 22T44 22T76 22T108 22T140 22" stroke="#ffd24a" />
      <path d="M-4 27Q12 15 28 27T60 27T92 27T124 27T156 27" stroke="#4cc3ff" />
    </g>
  ) },
  valentine: { w: 104, art: () => (
    <>
      <path d="M0 18Q26 30 52 18Q78 30 104 18" fill="none" stroke="#c96a8c" stroke-width="1.4" />
      <For each={[[13, 28, '#ff5f8f'], [39, 28, '#ffb3ca'], [65, 28, '#ff5f8f'], [91, 28, '#ff8fb1']] as const}>{([x, y, c]) => <path d={heart} transform={`translate(${x} ${y}) scale(1.15)`} fill={c} stroke="rgba(0,0,0,.25)" stroke-width=".6" />}</For>
    </>
  ) },
};

/** Its picture repeated along the whole width. */
function Along(props: { w: number; h: number; children: JSX.Element }) {
  const id = `ui-edge-${createUniqueId()}`;
  return (
    <svg width="100%" height={props.h}>
      <defs><pattern id={id} width={props.w} height={props.h} patternUnits="userSpaceOnUse">{props.children}</pattern></defs>
      <rect width="100%" height={props.h} fill={`url(#${id})`} />
    </svg>
  );
}

/** Easter: three tufts along the edge, with flowers and an egg, never cut off by its end. */
const Meadow = () => (
  <svg width="100%" height="38" overflow="visible">
    <Tuft at={5} w={46} h={20} y={29}><Flower x={14} y={-16} c="#fff" /><Flower x={34} y={-12} c="#ff8fb0" s={0.85} /></Tuft>
    <Tuft at={44} w={30} h={20} y={29}><Flower x={14} y={-13} c="#ffd6e4" s={0.85} /></Tuft>
    <Tuft at={76} w={58} h={20} y={29}><Egg x={30} y={-7} s={0.72} c="#6ec8ff" /><Flower x={53} y={-15} c="#fff" /></Tuft>
  </svg>
);

/** A cobweb in the corner and a spider on its thread. */
const Cobweb = () => (
  <svg class="ui-holiday-web" width="72" height="62" viewBox="0 0 72 62">
    <g fill="none" stroke="#cfd6e6" stroke-width="1.1" opacity=".75">
      <path d="M72 0L6 2M72 0L16 27M72 0L42 46M72 0L70 52" />
      <path d="M50 1Q53 7 53.500 9.500Q60 11 62 15Q67 14 71.400 17M30 1.500Q36 12 36 17.500Q47 20 53.500 29Q62 28 71 34M10 2Q18 17 18 26Q34 30 43 44Q57 42 70 49" />
    </g>
    <g class="ui-holiday-spider">
      <path d="M31 1V22" stroke="#cfd6e6" stroke-width="1" />
      <path d="M31 27L22 22M31 28L21 28M31 29L23 35M31 27L40 22M31 28L41 28M31 29L39 35" stroke="#0b0912" stroke-width="1.6" fill="none" />
      <circle cx="31" cy="28" r="5.500" fill="#1d1728" stroke="#6b5a8c" /><circle cx="29" cy="27" r="1.2" fill="#ffd24a" /><circle cx="33" cy="27" r="1.2" fill="#ffd24a" />
    </g>
  </svg>
);

const shown = (on: HolidayId | null | undefined) => (on === undefined ? holiday() : on);

/** `on`: another holiday than today's (null: none). */
export function HolidayEdge(props: { on?: HolidayId | null }) {
  const h = () => shown(props.on);
  return (
    <Show when={h() === 'halloween' ? 'web' : h() === 'easter' ? 'meadow' : h() && EDGE[h()!]} keyed>
      {(e) => <span class="ui-holiday-edge" classList={{ 'ui-holiday-snow': h() === 'christmas' }} aria-hidden="true">{e === 'web' ? <Cobweb /> : e === 'meadow' ? <Meadow /> : typeof e === 'object' && <Along w={e.w} h={38}>{e.art()}</Along>}</span>}
    </Show>
  );
}

/** Snow at Christmas and nothing on the other holidays: for the cards of a page that stand beside or below its first one. */
export const Snow = () => <Show when={holiday() === 'christmas'}><HolidayEdge /></Show>;

const BULBS = [[26, 16.6, '#ff6b6b'], [65, 22, '#ffd24a'], [104, 16.6, '#5ed39a'], [156, 16.6, '#6ec8ff'], [195, 22, '#c58bff'], [234, 16.6, '#ff9f43']] as const;

/** The chain of lights along the top of a page at Christmas. */
export function HolidayTop(props: { on?: HolidayId | null }) {
  return (
    <Show when={shown(props.on) === 'christmas'}>
      <span class="ui-holiday-top" aria-hidden="true">
        <Along w={260} h={34}>
          <path d="M0 0Q65 30 130 0Q195 30 260 0" fill="none" stroke="#3f5a4a" stroke-width="2" />
          <For each={BULBS}>{([x, y, c], i) => <g class="ui-holiday-bulb" style={{ 'animation-delay': `${i() * -0.7}s` }}><circle cx={x} cy={y} r="9" fill={c} opacity=".25" /><ellipse cx={x} cy={y} rx="4" ry="5.5" fill={c} /></g>}</For>
        </Along>
      </span>
    </Show>
  );
}

const Pumpkin = () => (
  <>
    <path d="M23 13C23 8 25 5 29 4" stroke="#6f9334" stroke-width="3.5" fill="none" stroke-linecap="round" />
    <ellipse cx="14" cy="28" rx="11" ry="15" fill="#e8761c" /><ellipse cx="34" cy="28" rx="11" ry="15" fill="#e8761c" /><ellipse cx="24" cy="28" rx="13" ry="16.5" fill="#f59a2e" />
    <path d="M10 20L15 14L18 20ZM38 20L33 14L30 20ZM9 34Q24 47 39 34L34 36L29 34.5L24 37L19 34.5L14 36Z" fill="#ffe27a" />
  </>
);

/** On the tabs at the bottom of a page: grass with eggs at Easter, two pumpkins at Halloween. */
export function HolidayFoot(props: { on?: HolidayId | null }) {
  const h = () => shown(props.on);
  return (
    <Show when={h() === 'easter' || h() === 'halloween'}>
      <span class="ui-holiday-foot" aria-hidden="true">
        <svg width="100%" height="40" overflow="visible">
          <Show when={h() === 'easter'} fallback={<><svg x="5%" overflow="visible"><g transform="translate(0 13) scale(.55)"><Pumpkin /></g></svg><svg x="87%" overflow="visible"><g transform="translate(0 7) scale(.68)"><Pumpkin /></g></svg></>}>
            <Tuft at={3} w={60} h={18} y={38}><Egg x={45} y={-6} s={0.66} c="#ff8fb0" tilt={-9} /><Flower x={13} y={-16} c="#fff" /></Tuft>
            <Tuft at={30} w={34} h={18} y={38}><Flower x={16} y={-13} c="#ff8fb0" s={0.9} /></Tuft>
            <Tuft at={58} w={40} h={18} y={38}><Egg x={28} y={-6} s={0.66} c="#8fdc8a" /></Tuft>
            <Tuft at={84} w={46} h={18} y={38}><Flower x={18} y={-15} c="#ffd6e4" /></Tuft>
          </Show>
        </svg>
      </span>
    </Show>
  );
}
