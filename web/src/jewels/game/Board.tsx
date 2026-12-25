// The board of a play area: the canvas as large as the frame gives it. In a level and in the modes.
import { createSignal, type JSX } from 'solid-js';
import './board.css';

export function useBoard() {
  const [size, setSize] = createSignal({ unit: 40, width: 0, height: 0 });
  return { size, opts: { onSize: setSize } };
}

/** `over`: beside the board or over all of it. */
export const Board = (props: { size: { width: number }; stage: (el: HTMLDivElement) => void; canvas: (el: HTMLCanvasElement) => void; label: string; over?: JSX.Element }) => (
  <div class="jewels-play" ref={(el) => props.stage(el)} style={{ '--board': `${props.size.width}px` }}>
    <canvas ref={(el) => props.canvas(el)} role="img" aria-label={props.label} />
    {props.over}
  </div>
);
