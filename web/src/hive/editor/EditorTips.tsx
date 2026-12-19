// How the editor is worked on a touch screen, shown once (and from the Help button): one finger draws the chosen cell,
// line clues go on the dots beside the comb (a tap turns them), two fingers move and zoom the board. Cards of the shared carousel, each with a
// little scene in CSS that loops (as Bubbles').
import { For } from 'solid-js';
import { Carousel } from '../../shared/Carousel';
import { t } from '../i18n';

const SEEN = 'games.hive.editorTips';
export const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** Whether the tips open by themselves: on a touch screen, the first time. */
export function tipsDue(): boolean {
  if (!touchScreen()) return false;
  try { return localStorage.getItem(SEEN) !== 'seen'; } catch { return false; }
}
function seen() { try { localStorage.setItem(SEEN, 'seen'); } catch { /* storage unavailable */ } }

const Finger = (props: { class: string }) => <span class={`edtip-finger ${props.class}`} aria-hidden="true" />;
const HEX = '10,1 30,1 39,18 30,35 10,35 1,18';
/** A cell: wax, honey or dark comb. */
export const HexPic = (props: { kind: 'cap' | 'honey' | 'comb' | 'gap'; class?: string; style?: Record<string, string> }) => (
  <svg class={`edtip-hex ${props.kind} ${props.class ?? ''}`} style={props.style} viewBox="0 0 40 36" aria-hidden="true"><polygon points={HEX} /></svg>
);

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
function PaintScene() {
  const row = [1, 2, 3, 4, 5];
  return (
    <div class="edtip-board hive" aria-hidden="true">
      <svg viewBox="0 0 220 130">
        <For each={grid(9, 4).filter((p) => !(p.r === 1 && row.includes(p.c)))}>{(p) => <Cell c={p.c} r={p.r} kind="gap" />}</For>
        <For each={row}>{(c, k) => <><Cell c={c} r={1} kind="gap" /><Cell c={c} r={1} kind="cap" class={`pop edtip-b${k()}`} /></>}</For>
      </svg>
      <Finger class="hv-drag" />
    </div>
  );
}

/**
 * A comb with dots on the gaps above it: a finger taps the middle one four times; its clue appears pointing down into
 * the cell below, turns to point down-right, then down-left (the three cells that gap touches), then goes.
 */
function LineScene() {
  const cells = grid(9, 4).filter((p) => p.c >= 1 && p.c <= 7 && p.r >= 1);
  const dots = [1, 2, 3, 4, 5, 6, 7].map((c) => ({ c, r: 0 }));
  return (
    <div class="edtip-board hive" aria-hidden="true">
      <svg viewBox="0 0 220 130">
        <For each={cells}>{(p) => <Cell c={p.c} r={p.r} kind={(p.c + p.r) % 3 ? 'cap' : 'comb'} />}</For>
        <For each={dots}>{(p) => <circle class="hv-dot" cx={hx(p.c)} cy={hy(p.c, p.r) + 4} r="2.6" classList={{ 'hv-dot-tapped': p.c === 3 }} />}</For>
        <g class="hv-tab">
          <path d="M-11,-9 h22 a4,4 0 0 1 4,4 v9 a4,4 0 0 1 -4,4 h-7 l-4,5 l-4,-5 h-7 a4,4 0 0 1 -4,-4 v-9 a4,4 0 0 1 4,-4 z" />
          <text y="3.5" text-anchor="middle">2</text>
        </g>
      </svg>
      <Finger class="hv-tap" />
    </div>
  );
}

/** Two fingers move the board up, then spread apart: it zooms in. */
function MoveScene() {
  const kinds: Kind[] = ['cap', 'honey', 'cap', 'comb', 'cap', 'honey'];
  const cells = grid(10, 6).filter((p) => (p.c * 7 + p.r * 3) % 11 !== 0);
  return (
    <div class="edtip-board hive" aria-hidden="true">
      <svg viewBox="0 0 220 130">
        <g class="hv-move">
          <For each={cells}>{(p) => <Cell c={p.c} r={p.r} kind={kinds[(p.c * 5 + p.r * 2) % kinds.length]} />}</For>
        </g>
      </svg>
      <Finger class="hv-two hv-left" />
      <Finger class="hv-two hv-right" />
    </div>
  );
}

export function EditorTips(props: { onClose: () => void }) {
  const close = () => { seen(); props.onClose(); };
  return (
    <div class="overlay">
      <div class="dialog hive-help editor-tips">
        <h2>{t('edTip.title')}</h2>
        <Carousel doneLabel={t('gotIt')} onDone={close} onClose={close} slides={[
          { section: t('edTip.title'), body: () => <><PaintScene /><p>{t('edTip.paint')}</p></> },
          { section: t('edTip.title'), body: () => <><LineScene /><p>{t('edTip.lines')}</p></> },
          { section: t('edTip.title'), body: () => <><MoveScene /><p>{t('edTip.move')}</p></> },
        ]} />
      </div>
    </div>
  );
}
