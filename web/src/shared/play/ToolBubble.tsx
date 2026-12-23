// A message at the tool it belongs to: over it at the bottom of the screen, below it at the top, beside it in a column.
// It never moves the board and always stays inside the window.
import { createEffect, createSignal, onCleanup, onMount, type ComponentProps } from 'solid-js';
import { playLayout } from '../layout';
import { dpadShown, leftHanded } from '../prefs';
import { Bubble } from '../ui/Bubble';
import './tool-bubble.css';

type Box = { left: number; top: number; width: number; height: number };
type Size = { width: number; height: number };
const GAP = 14, EDGE = 12, TIP = 22; // px: to its tool, to the window's edge, from a corner to the tip

export function placeBubble(tool: Box, size: Size, win: Size, beside: boolean): { left: number; top: number; point: 'down' | 'up' | 'left' | 'right'; at: number } {
  const inside = (v: number, length: number, room: number) => Math.max(EDGE, Math.min(v, room - length - EDGE));
  const x = tool.left + tool.width / 2, y = tool.top + tool.height / 2;
  const tip = (v: number, length: number) => Math.max(TIP, Math.min(v, length - TIP));
  if (beside) {
    const right = x > win.width / 2, top = inside(y - size.height / 2, size.height, win.height);
    return { left: right ? tool.left - GAP - size.width : tool.left + tool.width + GAP, top, point: right ? 'right' : 'left', at: tip(y - top, size.height) };
  }
  const over = y > win.height / 2, left = inside(x - size.width / 2, size.width, win.width);
  return { left, top: over ? tool.top - GAP - size.height : tool.top + tool.height + GAP, point: over ? 'down' : 'up', at: tip(x - left, size.width) };
}

/** `anchor`: its tool, or a sign in the head; `beside`: whether it stands beside it, when the layout alone does not say it (an editor's bar). The rest as in `Bubble`. */
export function ToolBubble(props: { anchor: HTMLElement | undefined; beside?: boolean } & Omit<ComponentProps<typeof Bubble>, 'point' | 'at' | 'style' | 'class'>) {
  let box!: HTMLDivElement;
  const [at, setAt] = createSignal<ReturnType<typeof placeBubble>>();
  const place = () => {
    if (!props.anchor) return;
    setAt(placeBubble(props.anchor.getBoundingClientRect(), { width: box.offsetWidth, height: box.offsetHeight }, { width: innerWidth, height: innerHeight }, props.beside ?? playLayout().endsWith('-side')));
  };
  onMount(() => {
    addEventListener('resize', place);
    const ro = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place); // its text changes, or a tool beside it goes
    ro?.observe(box);
    if (props.anchor?.parentElement) ro?.observe(props.anchor.parentElement);
    onCleanup(() => { ro?.disconnect(); removeEventListener('resize', place); });
  });
  createEffect(() => { playLayout(); leftHanded(); dpadShown(); props.anchor; queueMicrotask(place); });
  return (
    <div class="ui-tool-bubble" ref={box} style={{ left: `${at()?.left ?? 0}px`, top: `${at()?.top ?? 0}px`, visibility: at() ? undefined : 'hidden' }}>
      <Bubble {...props} point={at()?.point} at={at()?.at ?? 0} />
    </div>
  );
}
