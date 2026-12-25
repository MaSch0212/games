// The best solution on the editor's board, at the move the player of the frame says (shared/edit/SolutionPlayer.tsx).
import { createEffect, on, onCleanup, onMount } from 'solid-js';
import { compile } from '../core/board.js';
import { apply, start } from '../core/play.js';
import type { Happened, Layout, Move } from '../core/types';
import { hold } from '../game/drag';
import { createRenderer } from '../game/renderer';
import { t } from '../i18n';

export function Playback(props: { level: Layout; moves: Move[]; at: number }) {
  let stage!: HTMLDivElement, canvas!: HTMLCanvasElement;
  onMount(() => {
    const B = compile(props.level), r = createRenderer(canvas, stage, { plain: true }), states = [start(B)], evs: Happened[] = [];
    for (const m of props.moves) { const ev: Happened = {}; states.push(apply(B, states.at(-1)!, m, ev)); evs.push(ev); }
    r.load(B, states[0]!);
    createEffect(on(() => props.at, (k, was = 0) => {
      const m = props.moves[was];
      if (k === was + 1 && m) r.show(states[k]!, m, evs[was]!, hold(B, states[was]!, m[0])?.path(m[1]) ?? []);
      else r.show(states[k]!);
      return k;
    }, { defer: true }));
    onCleanup(() => r.destroy());
  });
  return <div class="escape-stage escape-edit-playback" ref={stage}><canvas ref={canvas} role="img" aria-label={t('board')} /></div>;
}
