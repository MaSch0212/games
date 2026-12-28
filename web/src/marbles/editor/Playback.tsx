// The best solution on the editor's board, at the box the player of the frame says (shared/edit/SolutionPlayer.tsx).
import { createEffect, on, onCleanup, onMount } from 'solid-js';
import { compile } from '../core/board.js';
import { apply, happened, start } from '../core/play.js';
import type { Happened, Layout, Tap } from '../core/types';
import { createRenderer } from '../game/renderer';
import { t } from '../i18n';

export function Playback(props: { level: Layout; taps: Tap[]; at: number }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  onMount(() => {
    const B = compile(props.level), r = createRenderer(canvas, stage), states = [start(B)], evs: Happened[] = [];
    for (const b of props.taps) { const ev = happened(); states.push(apply(B, states.at(-1)!, b, ev)); evs.push(ev); }
    const next = (k: number) => r.setTip(props.taps[k] ?? -1); // the box that comes next
    r.load(B, states[0]!); next(0);
    createEffect(on(() => props.at, (k, was = 0) => { if (k === was + 1) r.show(states[k]!, evs[was]); else r.rewind(states[k]!, true); next(k); return k; }, { defer: true }));
    onCleanup(() => r.destroy());
  });
  return <div class="marbles-stage marbles-edit-playback" ref={stage}><canvas ref={canvas} role="img" aria-label={t('board')} /></div>;
}
