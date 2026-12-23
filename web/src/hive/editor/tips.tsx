// How the editor works, five cards (shared/edit/HowTo.tsx shows them by themselves the first time, and from More): with a
// finger on a touch screen, with a mouse on a desktop. Each has a little scene in CSS that loops: the chosen cell is drawn
// by a drag, line clues go on the dots beside the comb (a tap turns them), a drag groups cells into a patch or joins them
// into a block, two fingers or the wheel zoom and move.
import { For } from 'solid-js';
import type { HowCard } from '../../shared/edit/HowTo';
import { touchScreen } from '../../shared/prefs';
import { t } from '../i18n';
import './tips.css';

/** Remembers that they were shown. */
export const TIPS_SEEN = 'games.hive.editorTips';

const Finger = (props: { class: string }) => <span class={`hive-how-finger ${props.class}`} />;
/**
 * A mouse pointer, its tip on the spot (moves like a finger, with the same classes); `wheel`: beside it a mouse whose
 * middle button is held, then whose wheel turns.
 */
const Cursor = (props: { class: string; wheel?: boolean }) => (
  <span class={`hive-how-cursor ${props.class}`}>
    <svg viewBox="0 0 16 22"><path d="M1,1 L1,17 L5,13.5 L8,20.5 L11,19 L8,12.3 L13.5,12.3 Z" /></svg>
    {props.wheel && <span class="hive-how-wheel"><b /><i /></span>}
  </span>
);
const Pointer = (props: { mouse: boolean; class: string }) => (props.mouse ? <Cursor class={props.class} /> : <Finger class={props.class} />);

// The scenes are drawn like the editor: flat-topped cells in columns, every other column half a cell lower, the
// gaps to draw on as dashed outlines. Board 220 × 130 px, a cell's radius 15.
const R = 15;
const hx = (c: number) => 22 + 22.5 * c;
const hy = (c: number, r: number) => 26 + 26 * r + (c & 1) * 13;
const hexPoints = (x: number, y: number, r = R) =>
  [0, 60, 120, 180, 240, 300].map((a) => `${(x + r * Math.cos((a * Math.PI) / 180)).toFixed(1)},${(y + r * Math.sin((a * Math.PI) / 180)).toFixed(1)}`).join(' ');
type Kind = 'cap' | 'honey' | 'comb' | 'gap';
const Cell = (props: { c: number; r: number; kind: Kind; class?: string }) => (
  <polygon class={`hx ${props.kind} ${props.class ?? ''}`} points={hexPoints(hx(props.c), hy(props.c, props.r), props.kind === 'gap' ? R * 0.8 : R * 0.97)} />
);
const grid = (cols: number, rows: number) => Array.from({ length: cols * rows }, (_, i) => ({ c: i % cols, r: Math.floor(i / cols) }));

/** A finger dragged along a row of outlines: a capped cell appears under it, one after the other. */
function PaintScene(props: { mouse: boolean }) {
  const row = [1, 2, 3, 4, 5];
  return (
    <div class="hive-how">
      <svg viewBox="0 0 220 130">
        <For each={grid(9, 4).filter((p) => !(p.r === 1 && row.includes(p.c)))}>{(p) => <Cell c={p.c} r={p.r} kind="gap" />}</For>
        <For each={row}>{(c, k) => <><Cell c={c} r={1} kind="gap" /><Cell c={c} r={1} kind="cap" class={`pop hive-how-b${k()}`} /></>}</For>
      </svg>
      <Pointer mouse={props.mouse} class="hive-how-drag" />
    </div>
  );
}

/**
 * A comb with dots on the gaps above it: a finger taps the middle one four times; its clue appears pointing down into
 * the cell below, turns to point down-right, then down-left (the three cells that gap touches), then goes.
 */
function LineScene(props: { mouse: boolean }) {
  const cells = grid(9, 4).filter((p) => p.c >= 1 && p.c <= 7 && p.r >= 1);
  const dots = [1, 2, 3, 4, 5, 6, 7].map((c) => ({ c, r: 0 }));
  return (
    <div class="hive-how">
      <svg viewBox="0 0 220 130">
        <For each={cells}>{(p) => <Cell c={p.c} r={p.r} kind={(p.c + p.r) % 3 ? 'cap' : 'comb'} />}</For>
        <For each={dots}>{(p) => <circle class="hive-how-dot" cx={hx(p.c)} cy={hy(p.c, p.r) + 4} r="2.6" classList={{ 'hive-how-dot-tapped': p.c === 3 }} />}</For>
        <g class="hive-how-tab">
          <path d="M-11,-9 h22 a4,4 0 0 1 4,4 v9 a4,4 0 0 1 -4,4 h-7 l-4,5 l-4,-5 h-7 a4,4 0 0 1 -4,-4 v-9 a4,4 0 0 1 4,-4 z" />
          <text y="3.5" text-anchor="middle">2</text>
        </g>
      </svg>
      <Pointer mouse={props.mouse} class="hive-how-tap" />
    </div>
  );
}

/**
 * A finger dragged along a row of caps groups them into a patch: each cell takes the patch's dark border as the finger
 * passes, then the patch's number shows on it.
 */
function PatchScene(props: { mouse: boolean }) {
  const row = [1, 2, 3, 4, 5];
  const bx = (hx(3) + hx(4)) / 2, by = (hy(3, 1) + hy(4, 1)) / 2;
  return (
    <div class="hive-how hive-how-patch">
      <svg viewBox="0 0 220 130">
        <For each={grid(9, 4)}>{(p) => <Cell c={p.c} r={p.r} kind={(p.c * 5 + p.r * 3) % 7 ? 'cap' : 'comb'} />}</For>
        <For each={row}>{(c, k) => <Cell c={c} r={1} kind="cap" class={`patched pop hive-how-b${k()}`} />}</For>
        <g class="hive-how-badge hive-how-b4" style={{ 'transform-origin': `${bx}px ${by}px` }}>
          <circle cx={bx} cy={by} r="7.5" />
          <text x={bx} y={by + 3.6} text-anchor="middle">2</text>
        </g>
      </svg>
      <Pointer mouse={props.mouse} class="hive-how-drag" />
    </div>
  );
}

/**
 * Blocks: a finger drags from one square unit to the one diagonally below it; the four units under it turn into one
 * block.
 */
function BlockScene(props: { mouse: boolean }) {
  const S = 26, X0 = 45, Y0 = 13, units = Array.from({ length: 20 }, (_, i) => ({ c: i % 5, r: Math.floor(i / 5) }));
  const joined = (u: { c: number; r: number }) => u.c >= 1 && u.c <= 2 && u.r >= 1 && u.r <= 2;
  return (
    <div class="hive-how hive-how-block">
      <svg viewBox="0 0 220 130">
        <For each={units}>{(u) => <rect class={`hx ${(u.c * 3 + u.r) % 4 ? 'cap' : 'comb'} ${joined(u) ? 'hive-how-unit' : ''}`} x={X0 + u.c * S + 1} y={Y0 + u.r * S + 1} width={S - 2} height={S - 2} rx="3" />}</For>
        <rect class="hx cap hive-how-joined" x={X0 + S + 1} y={Y0 + S + 1} width={2 * S - 2} height={2 * S - 2} rx="4" />
      </svg>
      <Pointer mouse={props.mouse} class="hive-how-diag" />
    </div>
  );
}

/** Two fingers move the board up, then spread apart: it zooms in. */
function MoveScene() {
  const kinds: Kind[] = ['cap', 'honey', 'cap', 'comb', 'cap', 'honey'];
  const cells = grid(10, 6).filter((p) => (p.c * 7 + p.r * 3) % 11 !== 0);
  return (
    <div class="hive-how">
      <svg viewBox="0 0 220 130">
        <g class="hive-how-move">
          <For each={cells}>{(p) => <Cell c={p.c} r={p.r} kind={kinds[(p.c * 5 + p.r * 2) % kinds.length]} />}</For>
        </g>
      </svg>
      <Finger class="hive-how-two hive-how-left" />
      <Finger class="hive-how-two hive-how-right" />
    </div>
  );
}

/** A mouse drags the board up with its middle button held, starting on a cell; then its wheel zooms in where it points. */
function MouseMoveScene() {
  const kinds: Kind[] = ['cap', 'honey', 'cap', 'comb', 'cap'];
  const cells = grid(10, 6).filter((p) => p.c >= 2 && p.c <= 7 && p.r <= 3 && (p.c * 7 + p.r * 3) % 11 !== 0);
  const gaps = grid(10, 6).filter((p) => !cells.some((q) => q.c === p.c && q.r === p.r) && p.c >= 1 && p.c <= 8 && p.r <= 4);
  return (
    <div class="hive-how">
      <svg viewBox="0 0 220 130">
        <g class="hive-how-move">
          <For each={gaps}>{(p) => <Cell c={p.c} r={p.r} kind="gap" />}</For>
          <For each={cells}>{(p) => <Cell c={p.c} r={p.r} kind={kinds[(p.c * 5 + p.r * 2) % kinds.length]} />}</For>
        </g>
      </svg>
      <Cursor class="hive-how-mouse" wheel />
    </div>
  );
}

export function tipCards(): HowCard[] {
  const mouse = !touchScreen();
  const say = (key: string) => t(mouse ? `${key}.mouse` : key);
  return [
    { scene: () => <PaintScene mouse={mouse} />, text: say('edTip.paint') },
    { scene: () => <LineScene mouse={mouse} />, text: say('edTip.lines') },
    { scene: () => <PatchScene mouse={mouse} />, text: say('edTip.patch') },
    { scene: () => <BlockScene mouse={mouse} />, text: say('edTip.cells') },
    { scene: () => (mouse ? <MouseMoveScene /> : <MoveScene />), text: say('edTip.move') },
  ];
}
