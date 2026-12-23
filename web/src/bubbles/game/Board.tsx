// The board of a play area: the canvas as large as the frame gives it, and what stands on it in the page (the count on the
// cannon, Swap, the rows out of sight), placed from the renderer's sizes (board.css). In a level, in Zen and in Rush.
import { createSignal, type JSX } from 'solid-js';
import { playLayout } from '../../shared/layout';
import { leftHanded } from '../../shared/prefs';
import { t } from '../i18n';
import './board.css';

/** `opts`: what the renderer needs for a play area (renderer.js). */
export function useBoard() {
  const [size, setSize] = createSignal({ unit: 40, width: 0, height: 0, x: 0, y: 0 });
  return { size, opts: { play: true, edges: () => playLayout() !== 'phone', onSize: setSize } };
}

/** `children`: on the board, in bubbles from the cannon; `over`: beside it or over all of it. */
export const Board = (props: {
  size: ReturnType<ReturnType<typeof useBoard>['size']>; stage: (el: HTMLDivElement) => void; canvas: (el: HTMLCanvasElement) => void;
  canSwap: boolean; onSwap: () => void; children?: JSX.Element; over?: JSX.Element; ms?: number;
}) => (
  <div class="bubbles-play" ref={(el) => props.stage(el)} data-ms={props.ms} style={{ '--board': `${props.size.width}px` }}>
    <canvas ref={(el) => props.canvas(el)} />
    <div class="bubbles-on" style={{ width: `${props.size.width}px`, height: `${props.size.height}px`, '--u': `${props.size.unit}px`, '--cx': `${props.size.x}px`, '--cy': `${props.size.y}px`, '--side': leftHanded() ? -1 : 1 }}>
      {props.children}
      <button type="button" class="bubbles-swap" data-sfx="none" title={t('swapTitle')} disabled={!props.canSwap} onClick={() => props.onSwap()} onContextMenu={(e) => { e.preventDefault(); props.onSwap(); }}><span>{t('swap')}</span></button>
    </div>
    {props.over}
  </div>
);
